import type { Application } from 'express';
import { pool } from '../../../config/db.js';
import logger from '../../../middlewares/logger.ts';
import { requireAuth, getUserFromRequest } from '../../../middlewares/auth.ts';

export function registerAdminIpListRoutes(app: Application) {
  // 获取IP列表
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.get('/api/admin/ip-list', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });

    try {
      // 检查是否为管理员
      const [userRows] = await pool.query('SELECT role FROM users WHERE id = ?', [payload.id]);
      // @ts-expect-error TS(7053): Element implicitly has an 'any' type because expre... Remove this comment to see the full error message
      const user = userRows[0];
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ error: '仅管理员可访问' });
      }

      const { type } = req.query || {};
      let query = 'SELECT id, ip_address, list_type, reason, created_at FROM ip_whitelist_blacklist';
      const params = [];

      if (type === 'whitelist' || type === 'blacklist') {
        query += ' WHERE list_type = ?';
        params.push(type);
      }

      query += ' ORDER BY created_at DESC';

      const [rows] = await pool.query(query, params);
      res.json(rows);
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('获取IP列表失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // 添加IP到白名单/黑名单
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.post('/api/admin/ip-list', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });

    try {
      // 检查是否为管理员
      const [userRows] = await pool.query('SELECT role FROM users WHERE id = ?', [payload.id]);
      // @ts-expect-error TS(7053): Element implicitly has an 'any' type because expre... Remove this comment to see the full error message
      const user = userRows[0];
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ error: '仅管理员可访问' });
      }

      const { ipAddress, listType, reason } = req.body || {};

      if (!ipAddress || !listType) {
        return res.status(400).json({ error: 'IP地址和列表类型必填' });
      }

      if (listType !== 'whitelist' && listType !== 'blacklist') {
        return res.status(400).json({ error: '列表类型必须是whitelist或blacklist' });
      }

      // 验证IP格式
      const ipPattern = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
      if (!ipPattern.test(ipAddress)) {
        return res.status(400).json({ error: 'IP地址格式不正确' });
      }

      try {
        const [result] = await pool.query(
          'INSERT INTO ip_whitelist_blacklist (ip_address, list_type, created_by, reason) VALUES (?, ?, ?, ?)',
          [ipAddress, listType, payload.id, reason || null]
        );

        logger.info('管理员添加IP', {
          userId: payload.id,
          ip: ipAddress,
          listType: listType === 'whitelist' ? '白名单' : '黑名单'
        });
        // @ts-expect-error TS(2339): Property 'insertId' does not exist on type 'QueryR... Remove this comment to see the full error message
        res.json({ id: result.insertId, ok: true });
      } catch (e) {
        // @ts-expect-error TS(2571): Object is of type 'unknown'.
        if (e?.code === 'ER_DUP_ENTRY') {
          return res.status(409).json({ error: '该IP已存在于列表中' });
        }
        throw e;
      }
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('添加IP失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // 从白名单/黑名单删除IP
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.delete('/api/admin/ip-list/:id', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });

    try {
      // 检查是否为管理员
      const [userRows] = await pool.query('SELECT role FROM users WHERE id = ?', [payload.id]);
      // @ts-expect-error TS(7053): Element implicitly has an 'any' type because expre... Remove this comment to see the full error message
      const user = userRows[0];
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ error: '仅管理员可访问' });
      }

      const id = Number(req.params.id);
      if (!id) {
        return res.status(400).json({ error: '缺少记录ID' });
      }

      const [result] = await pool.query(
        'DELETE FROM ip_whitelist_blacklist WHERE id = ?',
        [id]
      );

      // @ts-expect-error TS(2339): Property 'affectedRows' does not exist on type 'Qu... Remove this comment to see the full error message
      if (result.affectedRows === 0) {
        return res.status(404).json({ error: '记录不存在' });
      }

      logger.info('管理员删除IP记录', { userId: payload.id, recordId: id });
      res.json({ ok: true });
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('删除IP失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });
}
