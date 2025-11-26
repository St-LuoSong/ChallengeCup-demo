import type { Application } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../../../config/db.js';
import logger from '../../../middlewares/logger.ts';

export function registerBindRoutes(app: Application) {
  app.post('/api/auth/bind-email', async (req, res) => {
    try {
      const { usernameOrEmail, password, email } = req.body || {};
      if (!usernameOrEmail || !password || !email) {
        return res.status(400).json({ error: '帐号/邮箱、密码、新邮箱均必填' });
      }
      if (!/^\S+@\S+\.[A-Za-z]{2,}$/.test(String(email))) {
        return res.status(400).json({ error: '邮箱格式不正确' });
      }
      const [rows] = await pool.query<any[]>('SELECT * FROM users WHERE username = ? OR email = ?', [usernameOrEmail, usernameOrEmail]);
      const user = rows[0];
      if (!user) return res.status(404).json({ error: '用户不存在' });
      const ok = await bcrypt.compare(password, user.password_hash);
      if (!ok) return res.status(401).json({ error: '密码错误' });
      await pool.query('UPDATE users SET email = ? WHERE id = ?', [email, user.id]);
      logger.info('绑定邮箱成功', { userId: user.id, username: user.username, email });
      res.json({ ok: true });
    } catch (error: any) {
      if (error?.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: '邮箱已被其他账户绑定' });
      }
      logger.error('绑定邮箱失败', { error: error.message, code: error.code });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  app.post('/api/auth/bind-qq', async (req, res) => {
    try {
      const { usernameOrEmail, password, qq } = req.body || {};
      if (!usernameOrEmail || !password || !qq) {
        return res.status(400).json({ error: '帐号/邮箱、密码、QQ号均必填' });
      }
      if (!/^\d{5,12}$/.test(String(qq))) {
        return res.status(400).json({ error: 'QQ号需为5-12位数字' });
      }
      const [rows] = await pool.query<any[]>('SELECT * FROM users WHERE username = ? OR email = ?', [usernameOrEmail, usernameOrEmail]);
      const user = rows[0];
      if (!user) return res.status(404).json({ error: '用户不存在' });
      const ok = await bcrypt.compare(password, user.password_hash);
      if (!ok) return res.status(401).json({ error: '密码错误' });
      await pool.query('UPDATE users SET qq_id = ? WHERE id = ?', [qq, user.id]);
      logger.info('绑定QQ成功', { userId: user.id, username: user.username, qq });
      res.json({ ok: true });
    } catch (error: any) {
      if (error?.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: 'QQ号已被其他账户绑定' });
      }
      logger.error('绑定QQ失败', { error: error.message, code: error.code });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });
}
