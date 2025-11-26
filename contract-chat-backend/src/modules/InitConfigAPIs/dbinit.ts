import bcrypt from 'bcryptjs';
import { pool, initDb } from '../../../config/db.js';
import logger from '../../../middlewares/logger.js';
// @ts-expect-error TS(6192): All imports in import declaration are unused.
import { query, queryOne, insert, update, remove } from '../../../config/db-utils.js';

// 提供给 server.ts 或独立脚本调用的数据库初始化入口
export async function initDatabase() {
  try {
    await initDb();
    logger.info('数据库初始化完成');
    await createAdminUser();
  } catch (e) {
    // @ts-expect-error TS(2571): Object is of type 'unknown'.
    logger.error('数据库初始化失败', { error: e.message, stack: e.stack });
  }
}

export async function createAdminUser() {
  try {
    const adminUsername = process.env.ADMIN_USERNAME || 'admin';
    const adminPassword = process.env.ADMIN_PASSWORD || 'Admin123';
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@example.com';
    const adminCollegeId = process.env.ADMIN_COLLEGE_ID || '0000000000';

    logger.debug('检查管理员用户配置', {
      username: adminUsername,
      email: adminEmail,
      collegeId: adminCollegeId
    });

    const [existingByUsername] = await pool.query(
      'SELECT id, username, role FROM users WHERE username = ?',
      [adminUsername]
    );

    // @ts-expect-error TS(2339): Property 'length' does not exist on type 'QueryRes... Remove this comment to see the full error message
    if (existingByUsername.length > 0) {
      // @ts-expect-error TS(7053): Element implicitly has an 'any' type because expre... Remove this comment to see the full error message
      const existingUser = existingByUsername[0];
      if (existingUser.role === 'admin') {
        logger.info('管理员用户已存在', { username: adminUsername, id: existingUser.id });
        return;
      } else {
        logger.warn('用户名已存在，但不是管理员角色，跳过创建', { username: adminUsername });
        return;
      }
    }

    try {
      const [existingAdmin] = await pool.query(
        'SELECT id, username FROM users WHERE role = ?',
        ['admin']
      );
      // @ts-expect-error TS(2339): Property 'length' does not exist on type 'QueryRes... Remove this comment to see the full error message
      if (existingAdmin.length > 0) {
        // @ts-expect-error TS(7053): Element implicitly has an 'any' type because expre... Remove this comment to see the full error message
        logger.info('管理员用户已存在（其他账号）', { username: existingAdmin[0].username, id: existingAdmin[0].id });
        return;
      }
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.warn('无法检查role字段，可能表结构需要更新', { error: e.message });
    }

    logger.info('正在创建管理员用户', { username: adminUsername });
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    const [result] = await pool.query(
      'INSERT INTO users (college_id, username, email, password_hash, role) VALUES (?, ?, ?, ?, ?)',
      [adminCollegeId, adminUsername, adminEmail, passwordHash, 'admin']
    );

    logger.info('管理员用户创建成功', {
      // @ts-expect-error TS(2339): Property 'insertId' does not exist on type 'QueryR... Remove this comment to see the full error message
      id: result.insertId,
      username: adminUsername,
      email: adminEmail,
      collegeId: adminCollegeId,
      role: 'admin'
    });
    logger.warn('请在生产环境中修改管理员密码！');
  } catch (e) {
    // @ts-expect-error TS(2571): Object is of type 'unknown'.
    if (e?.code === 'ER_DUP_ENTRY') {
      logger.info('管理员用户已存在（用户名或邮箱冲突）');
    } else {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('创建管理员用户失败', { error: e.message, stack: e.stack, code: e.code });
    }
  }
}