import type { Application } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../../../config/db.js';
import logger from '../../../middlewares/logger.ts';
import { signToken, getUserFromRequest } from '../../../middlewares/auth.ts';
import { getCaptchaData, deleteCaptchaData } from '../auth/SMTP.ts';

// =============================================================================
// 登录锁定管理逻辑（从 loginlockedmanage.ts 内联）
// =============================================================================

interface LoginLockRow {
  id: number;
  lock_type: string;
  lock_key: string;
  fail_count: number;
  lock_until: Date | string | null;
  lock_duration: number;
  daily_lock_count: number;
  last_lock_date: Date | string | null;
  is_permanent_lock: boolean;
}

async function checkLoginLock(lockType: any, lockKey: any) {
  const [rows] = await pool.query<LoginLockRow[]>(
    'SELECT * FROM login_locks WHERE lock_type = ? AND lock_key = ?',
    [lockType, lockKey]
  );

  if (rows.length === 0) {
    return { locked: false };
  }

  const lock = rows[0];
  const now = new Date();

  // 检查是否是永久锁定（当天锁定5次）
  if (lock.is_permanent_lock) {
    const today = new Date().toISOString().split('T')[0];
    const lastLockDate = lock.last_lock_date ? new Date(lock.last_lock_date).toISOString().split('T')[0] : null;

    // 如果最后锁定日期不是今天，重置永久锁定
    if (lastLockDate !== today) {
      await pool.query(
        'UPDATE login_locks SET is_permanent_lock = FALSE, daily_lock_count = 0, fail_count = 0, lock_until = NULL WHERE id = ?',
        [lock.id]
      );
      return { locked: false };
    }

    return {
      locked: true,
      permanent: true,
      message: '账户因多次登录失败已被锁定，请明天再试'
    };
  }

  // 检查是否还在锁定期内
  if (lock.lock_until && new Date(lock.lock_until) > now) {
    const lockUntilDate = new Date(lock.lock_until as any);
    const lockTime = Math.ceil((lockUntilDate.getTime() - now.getTime()) / 1000 / 60);
    return {
      locked: true,
      permanent: false,
      lockTime: lockTime,
      message: `账户已被锁定，请${lockTime}分钟后再试`
    };
  }

  return { locked: false };
}

async function recordLoginFailure(lockType: any, lockKey: any, isAdmin = false) {
  // 管理员账户不受限制
  if (isAdmin) {
    return;
  }

  const [rows] = await pool.query(
    'SELECT * FROM login_locks WHERE lock_type = ? AND lock_key = ?',
    [lockType, lockKey]
  );

  const today = new Date().toISOString().split('T')[0];
  const failThreshold = 6; // 连续失败6次锁定
  const maxDailyLocks = 5; // 每天最多锁定5次
  const baseLockDuration = 900; // 15分钟（秒）

  // @ts-expect-error TS(2339): Property 'length' does not exist on type 'QueryResult<any>'
  if (rows.length === 0) {
    // 创建新记录
    const failCount = 1;
    if (failCount >= failThreshold) {
      const lockDuration = baseLockDuration;
      const lockUntil = new Date(Date.now() + lockDuration * 1000);
      await pool.query(
        'INSERT INTO login_locks (lock_type, lock_key, fail_count, lock_until, lock_duration, daily_lock_count, last_lock_date) VALUES (?, ?, ?, ?, ?, 1, ?)',
        [lockType, lockKey, failCount, lockUntil, lockDuration, today]
      );
    } else {
      await pool.query(
        'INSERT INTO login_locks (lock_type, lock_key, fail_count, last_lock_date) VALUES (?, ?, ?, ?)',
        [lockType, lockKey, failCount, today]
      );
    }
  } else {
    const lock = rows[0];
    const lastLockDate = lock.last_lock_date ? new Date(lock.last_lock_date).toISOString().split('T')[0] : null;

    // 如果最后锁定日期不是今天，重置计数
    if (lastLockDate !== today) {
      const failCount = 1;
      if (failCount >= failThreshold) {
        const lockDuration = baseLockDuration;
        const lockUntil = new Date(Date.now() + lockDuration * 1000);
        await pool.query(
          'UPDATE login_locks SET fail_count = ?, lock_until = ?, lock_duration = ?, daily_lock_count = 1, last_lock_date = ?, is_permanent_lock = FALSE WHERE id = ?',
          [failCount, lockUntil, lockDuration, today, lock.id]
        );
      } else {
        await pool.query(
          'UPDATE login_locks SET fail_count = ?, daily_lock_count = 0, last_lock_date = ?, is_permanent_lock = FALSE WHERE id = ?',
          [failCount, today, lock.id]
        );
      }
    } else {
      // 同一天，增加失败次数
      const failCount = lock.fail_count + 1;

      if (failCount >= failThreshold) {
        // 检查当天锁定次数
        if (lock.daily_lock_count >= maxDailyLocks) {
          // 永久锁定
          await pool.query(
            'UPDATE login_locks SET fail_count = ?, is_permanent_lock = TRUE, lock_until = NULL WHERE id = ?',
            [failCount, lock.id]
          );
        } else {
          // 计算锁定时长（每次增加15分钟）
          const lockDuration = baseLockDuration * (lock.daily_lock_count + 1);
          const lockUntil = new Date(Date.now() + lockDuration * 1000);
          await pool.query(
            'UPDATE login_locks SET fail_count = ?, lock_until = ?, lock_duration = ?, daily_lock_count = daily_lock_count + 1 WHERE id = ?',
            [failCount, lockUntil, lockDuration, lock.id]
          );
        }
      } else {
        await pool.query(
          'UPDATE login_locks SET fail_count = ? WHERE id = ?',
          [failCount, lock.id]
        );
      }
    }
  }
}

export async function clearLoginFailure(lockType: any, lockKey: any) {
  await pool.query(
    'UPDATE login_locks SET fail_count = 0, lock_until = NULL WHERE lock_type = ? AND lock_key = ?',
    [lockType, lockKey]
  );
}

// 获取客户端IP地址
function getClientIp(req: any) {
  return req.ip ||
    req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
    req.headers['x-real-ip'] ||
    req.connection?.remoteAddress ||
    'unknown';
}

// 检查IP是否在黑名单/白名单
async function checkIpList(ip: any) {
  const [blacklist] = await pool.query<any[]>(
    'SELECT * FROM ip_whitelist_blacklist WHERE ip_address = ? AND list_type = ?',
    [ip, 'blacklist']
  );

  if (blacklist.length > 0) {
    return { blocked: true, reason: 'IP已被加入黑名单' };
  }

  const [whitelist] = await pool.query<any[]>(
    'SELECT * FROM ip_whitelist_blacklist WHERE ip_address = ? AND list_type = ?',
    [ip, 'whitelist']
  );

  return { blocked: false, whitelisted: whitelist.length > 0 };
}

export function registerLoginRoutes(app: Application) {
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.post('/api/auth/login', async (req, res) => {
    try {
      const { usernameOrEmail, username, password, 'college-id': collegeId, captchaKey, captchaX } = req.body || {};
      const ue = usernameOrEmail ?? username;
      if (!ue || !password) {
        return res.status(400).json({ error: '帐号/邮箱与密码必填' });
      }

      // 验证滑块验证码
      if (!captchaKey || captchaX === undefined || captchaX === null) {
        logger.debug('登录验证失败: 缺少验证码参数');
        return res.status(400).json({ error: '请完成滑块验证' });
      }

      const captchaData = getCaptchaData(captchaKey);
      if (!captchaData || captchaData.type !== 'slider') {
        logger.debug('登录验证失败: 验证码不存在或类型错误');
        return res.status(400).json({ error: '验证码已过期，请刷新后重试' });
      }

      if (captchaData.expires < Date.now()) {
        deleteCaptchaData(captchaKey);
        logger.debug('登录验证失败: 验证码已过期');
        return res.status(400).json({ error: '验证码已过期，请刷新后重试' });
      }

      const targetX = captchaData.code;
      const userX = parseInt(captchaX);

      // 检查userX是否为有效数字
      if (isNaN(userX) || userX < 0) {
        deleteCaptchaData(captchaKey);
        logger.debug('登录验证失败: 验证码位置无效', { userX });
        return res.status(400).json({ error: '验证码位置无效，请重试' });
      }

      // 滑块验证码验证逻辑：
      // 由于前端wrapper宽度可能动态变化，我们采用更宽松的验证方式
      // 只要用户拖动到接近终点（位置足够大）就算通过验证

      // 估算：wrapper宽度约300px，滑块宽度40px，最大拖动位置约260px
      // 但为了兼容不同屏幕尺寸，我们使用相对百分比
      const estimatedMaxX = 260; // 估算的最大拖动位置
      const userPercent = (userX / estimatedMaxX) * 100; // 用户拖动位置的百分比

      // 验证逻辑：只要满足以下任一条件即通过
      // 1. 用户拖动到接近终点（位置百分比 >= 75%，即拖动到75%以上就算通过，更宽松）
      // 2. 或者用户拖动位置与目标位置接近（±25px误差，更宽松）
      const distanceToTarget = Math.abs(userX - targetX);
      const isValid = userPercent >= 75 || distanceToTarget <= 25;

      logger.debug('滑块验证详情', {
        userPercent: userPercent.toFixed(1) + '%',
        distanceToTarget,
        isValid
      });

      if (!isValid) {
        deleteCaptchaData(captchaKey);
        return res.status(400).json({ error: '验证码验证失败，请重试' });
      }

      logger.debug('滑块验证成功');

      deleteCaptchaData(captchaKey);

      // 获取客户端IP
      const clientIp = getClientIp(req);

      // 检查IP黑名单
      const ipCheck = await checkIpList(clientIp);
      if (ipCheck.blocked) {
        return res.status(403).json({ error: ipCheck.reason });
      }

      // 查询用户
      let query: string;
      let params: any[];
      if (collegeId) {
        query = 'SELECT * FROM users WHERE (username = ? OR email = ?) AND college_id = ?';
        params = [ue, ue, collegeId];
      } else {
        query = 'SELECT * FROM users WHERE username = ? OR email = ?';
        params = [ue, ue];
      }

      const [rows] = await pool.query<any[]>(query, params);
      const user = rows?.[0] as any;

      const isAdmin = user && user.role === 'admin';

      // 检查账户锁定（管理员不受限制）
      if (!isAdmin && user) {
        const usernameLock = await checkLoginLock('username', user.username);
        if (usernameLock.locked) {
          return res.status(423).json({
            error: usernameLock.message,
            permanent: usernameLock.permanent,
            lockTime: usernameLock.lockTime
          });
        }
      }

      // 检查IP锁定（管理员不受限制）
      if (!isAdmin) {
        const ipLock = await checkLoginLock('ip', clientIp);
        if (ipLock.locked) {
          return res.status(423).json({
            error: ipLock.message,
            permanent: ipLock.permanent,
            lockTime: ipLock.lockTime
          });
        }
      }

      if (!user) {
        logger.warn('登录失败: 用户不存在', { usernameOrEmail: ue, ip: clientIp });
        // 记录失败（仅非管理员）
        if (!isAdmin) {
          await recordLoginFailure('ip', clientIp, false);
        }
        return res.status(401).json({ error: '用户不存在' });
      }

      const ok = await bcrypt.compare(password, user.password_hash);
      if (!ok) {
        logger.warn('登录失败: 密码错误', { username: user.username, userId: user.id, ip: clientIp });
        // 记录失败（仅非管理员）
        if (!isAdmin) {
          await recordLoginFailure('username', user.username, false);
          await recordLoginFailure('ip', clientIp, false);
        }
        return res.status(401).json({ error: '密码错误' });
      }

      // 登录成功，清除失败记录
      if (!isAdmin) {
        await clearLoginFailure('username', user.username);
        // IP的失败记录不清除，因为可能还有其他账户的失败记录
      }

      const token = signToken({ id: user.id, username: user.username });
      res.cookie('auth_token', token, { httpOnly: true, sameSite: 'lax' });
      logger.info('登录成功', { username: user.username, userId: user.id, role: user.role || 'user' });
      res.json({ id: user.id, username: user.username });
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('登录失败', { error: e.message, stack: e.stack });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // 退出登录
  // @ts-expect-error TS(6133): 'req' is declared but its value is never read.
  app.get('/api/auth/logout', (req, res) => {
    res.clearCookie('auth_token');
    res.json({ ok: true });
  });

  // 获取当前登录用户信息
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.get('/api/auth/me', async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) {
      // 未登录时返回401，但不重定向（让前端处理）
      return res.status(401).json({ error: '未登录' });
    }
    try {
      const [rows] = await pool.query(
        'SELECT id, username, email, avatar_url, college_id, role, created_at FROM users WHERE id = ?',
        [payload.id],
      );
      // @ts-expect-error TS(7053): Element implicitly has an 'any' type because expre... Remove this comment to see the full error message
      const user = rows?.[0];
      if (!user) return res.status(404).json({ error: '用户不存在' });
      res.json(user);
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('获取用户失败', { error: e.message, userId: payload?.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });
}
