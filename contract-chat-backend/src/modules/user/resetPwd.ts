import type { Application } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../../../config/db.js';
import logger from '../../../middlewares/logger.ts';
import { getEmailCodeData, deleteEmailCodeData } from '../auth/SMTP.ts';
import { clearLoginFailure } from './userlogin.ts';

export function registerResetPwdRoutes(app: Application) {
  // 重置密码API
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.post('/api/auth/reset-password', async (req, res) => {
    try {
      const { usernameOrEmail, email, emailCode, newPassword } = req.body || {};

      const errs: string[] = [];

      if (!usernameOrEmail) {
        errs.push('用户名或邮箱必填');
      }

      if (!email) {
        errs.push('邮箱必填');
      } else {
        const emailPattern = /^[A-Za-z0-9._%+-]+@(qq\.com|163\.com|126\.com|yeah\.net)$/;
        if (!emailPattern.test(email)) {
          errs.push('邮箱必须是QQ邮箱(@qq.com)或网易邮箱(@163.com, @126.com, @yeah.net)');
        }
      }

      if (!emailCode || !/^\d{6}$/.test(emailCode)) {
        errs.push('验证码必须是6位数字');
      } else {
        const codeData = getEmailCodeData(email);
        if (!codeData) {
          errs.push('验证码已过期或未发送，请重新获取');
        } else if (codeData.expires < Date.now()) {
          deleteEmailCodeData(email);
          errs.push('验证码已过期，请重新获取');
        } else if (codeData.code !== emailCode) {
          errs.push('验证码错误');
        }
      }

      const pwd = String(newPassword || '');
      if (!/^[A-Za-z0-9]{1,16}$/.test(pwd) || !/[0-9]/.test(pwd) || !/[a-z]/.test(pwd) || !/[A-Z]/.test(pwd)) {
        errs.push('密码需为数字与字母组合且包含大小写，最长16位');
      }

      if (errs.length) {
        return res.status(400).json({ error: errs.join('；') });
      }

      // 查询用户
      const [rows] = await pool.query(
        'SELECT * FROM users WHERE (username = ? OR email = ?) AND email = ?',
        [usernameOrEmail, usernameOrEmail, email]
      );

      // @ts-expect-error TS(2339): Property 'length' does not exist on type 'QueryRes... Remove this comment to see the full error message
      if (rows.length === 0) {
        return res.status(404).json({ error: '用户不存在或邮箱不匹配' });
      }

      // @ts-expect-error TS(7053): Element implicitly has an 'any' type because expre... Remove this comment to see the full error message
      const user = rows[0];

      // 验证邮箱是否匹配
      if (user.email.toLowerCase() !== email.toLowerCase()) {
        return res.status(400).json({ error: '邮箱与账户不匹配' });
      }

      // 更新密码
      const passwordHash = await bcrypt.hash(newPassword, 10);
      await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, user.id]);

      // 删除验证码
      deleteEmailCodeData(email);

      // 清除登录失败记录
      await clearLoginFailure('username', user.username);

      logger.info('密码重置成功', { userId: user.id, username: user.username });
      res.json({ ok: true, message: '密码重置成功' });
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('重置密码失败', { error: e.message, code: e.code });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });
}
