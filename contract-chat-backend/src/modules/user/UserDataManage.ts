import type { Application } from 'express';
import { pool } from '../../../config/db.js';
import logger from '../../../middlewares/logger.ts';
import { requireAuth, getUserFromRequest } from '../../../middlewares/auth.ts';

// 统一注册用户数据相关 API：历史记录、收藏、头像、设置
export function registerUserDataRoutes(app: Application) {
  // 用户历史记录相关 API
  app.get('/api/user/history', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    try {
      const [rows] = await pool.query(
        'SELECT id, question_text, answer_text, created_at FROM user_histories WHERE user_id = ? ORDER BY id DESC',
        [payload.id],
      );
      // @ts-expect-error TS(2339): Property 'length' does not exist on type 'QueryResult<any>'
      logger.debug('获取用户历史记录', { userId: payload.id, count: rows.length });
      res.json(rows);
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('获取历史失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  app.post('/api/user/history', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    const { question, answer } = req.body || {};
    if (!question || !answer) return res.status(400).json({ error: '问题与答案均必填' });
    try {
      const [result] = await pool.query(
        'INSERT INTO user_histories (user_id, question_text, answer_text) VALUES (?, ?, ?)',
        [payload.id, String(question), String(answer)],
      );
      // @ts-expect-error TS(2339): Property 'insertId' does not exist on type 'QueryResult<any>'
      logger.debug('添加用户历史记录', { userId: payload.id, recordId: result.insertId });
      // @ts-expect-error TS(2339): Property 'insertId' does not exist on type 'QueryResult<any>'
      res.status(201).json({ id: result.insertId });
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('添加历史失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  app.delete('/api/user/history/:id', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ error: '缺少记录ID' });
    try {
      const [result] = await pool.query(
        'DELETE FROM user_histories WHERE id = ? AND user_id = ?',
        [id, payload.id],
      );
      // @ts-expect-error TS(2339): Property 'affectedRows' does not exist on type 'QueryResult<any>'
      if (result.affectedRows === 0) {
        logger.warn('尝试删除其他用户的记录', { userId: payload.id, recordId: id });
        return res.status(404).json({ error: '记录不存在或无权限' });
      }
      logger.debug('删除用户历史记录', { userId: payload.id, recordId: id });
      res.json({ ok: true });
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('删除历史失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // 用户收藏相关 API
  app.get('/api/user/favorites', async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) {
      // 游客模式，返回空数组
      return res.json([]);
    }
    try {
      const [rows] = await pool.query(
        'SELECT id, favorite_type, ref_id, ref_title, ref_payload, created_at FROM user_favorites WHERE user_id = ? ORDER BY created_at DESC',
        [payload.id],
      );

      // 转换为前端需要的格式
      // @ts-expect-error TS(2339): Property 'map' does not exist on type 'QueryResult<any>'
      const favorites = rows.map((row: any) => ({
        id: row.ref_id || String(row.id),
        title: row.ref_title || '未命名收藏',
        content: row.ref_payload || '',
        timestamp: row.created_at ? row.created_at.getTime() : Date.now(),
        // 数据库ID，用于删除
        favoriteId: row.id,
        type: row.favorite_type,
      }));

      logger.debug('获取用户收藏', { userId: payload.id, count: favorites.length });
      res.json(favorites);
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('获取收藏失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  app.post('/api/user/favorites', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    const { type, refId, refTitle, refPayload } = req.body || {};
    if (!type) return res.status(400).json({ error: '收藏类型必填' });
    try {
      // 检查是否已存在
      const [existing] = await pool.query(
        'SELECT id FROM user_favorites WHERE user_id = ? AND favorite_type = ? AND ref_id = ?',
        [payload.id, String(type), refId ? String(refId) : null],
      );

      // @ts-expect-error TS(2339): Property 'length' does not exist on type 'QueryResult<any>'
      if (existing.length > 0) {
        // 更新现有收藏
        await pool.query(
          'UPDATE user_favorites SET ref_title = ?, ref_payload = ?, created_at = CURRENT_TIMESTAMP WHERE id = ?',
          // @ts-expect-error TS(7053): Element implicitly has an 'any' type because expression of type '0' can't be used to index type 'QueryResult<any>'
          [refTitle ? String(refTitle) : null, refPayload ? String(refPayload) : null, existing[0].id],
        );
        // @ts-expect-error TS(7053): Element implicitly has an 'any' type because expression of type '0' can't be used to index type 'QueryResult<any>'
        logger.debug('更新用户收藏', { userId: payload.id, favoriteId: existing[0].id });
        // @ts-expect-error TS(7053): Element implicitly has an 'any' type because expression of type '0' can't be used to index type 'QueryResult<any>'
        return res.json({ id: existing[0].id });
      }

      // 创建新收藏
      const [result] = await pool.query(
        'INSERT INTO user_favorites (user_id, favorite_type, ref_id, ref_title, ref_payload) VALUES (?, ?, ?, ?, ?)',
        [payload.id, String(type), refId ? String(refId) : null, refTitle ? String(refTitle) : null, refPayload ? String(refPayload) : null],
      );
      // @ts-expect-error TS(2339): Property 'insertId' does not exist on type 'QueryResult<any>'
      logger.debug('添加用户收藏', { userId: payload.id, favoriteId: result.insertId });
      // @ts-expect-error TS(2339): Property 'insertId' does not exist on type 'QueryResult<any>'
      res.status(201).json({ id: result.insertId });
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      if (e?.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: '该收藏已存在' });
      }
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('添加收藏失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  app.delete('/api/user/favorites/:id', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    const id = req.params.id;
    if (!id) return res.status(400).json({ error: '缺少记录ID' });
    try {
      // 支持通过ref_id或数据库id删除
      const [result] = await pool.query(
        'DELETE FROM user_favorites WHERE user_id = ? AND (ref_id = ? OR id = ?)',
        [payload.id, id, parseInt(id) || 0],
      );
      // @ts-expect-error TS(2339): Property 'affectedRows' does not exist on type 'QueryResult<any>'
      if (result.affectedRows === 0) {
        logger.warn('尝试删除其他用户的收藏', { userId: payload.id, recordId: id });
        return res.status(404).json({ error: '记录不存在或无权限' });
      }
      logger.debug('删除用户收藏', { userId: payload.id, recordId: id });
      res.json({ ok: true });
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('删除收藏失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // 用户头像
  app.patch('/api/user/avatar', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    const { avatarUrl } = req.body || {};
    if (!avatarUrl) return res.status(400).json({ error: '头像地址必填' });
    try {
      await pool.query('UPDATE users SET avatar_url = ? WHERE id = ?', [String(avatarUrl), payload.id]);
      res.json({ ok: true });
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('更新头像失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // 用户设置：获取
  app.get('/api/user/settings', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    try {
      const [rows] = await pool.query(
        'SELECT language, theme, avatar_dataurl FROM user_settings WHERE user_id = ?',
        [payload.id],
      );

      // @ts-expect-error TS(2339): Property 'length' does not exist on type 'QueryResult<any>'
      if (rows.length === 0) {
        // 初始化默认设置
        await pool.query(
          'INSERT INTO user_settings (user_id, language, theme) VALUES (?, ?, ?)',
          [payload.id, 'zh-CN', 'light'],
        );
        return res.json({ language: 'zh-CN', theme: 'light', avatarDataurl: null });
      }

      // @ts-expect-error TS(7053): Element implicitly has an 'any' type because expression of type '0' can't be used to index type 'QueryResult<any>'
      const row = rows[0];
      logger.debug('获取用户设置', { userId: payload.id });
      res.json({
        language: row.language || 'zh-CN',
        theme: row.theme || 'light',
        avatarDataurl: row.avatar_dataurl || null,
      });
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('获取用户设置失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // 用户设置：更新
  app.put('/api/user/settings', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    try {
      const { language, theme, avatarDataurl } = req.body || {};

      const updateFields: string[] = [];
      const updateValues: any[] = [];

      if (language !== undefined) {
        updateFields.push('language = ?');
        updateValues.push(String(language));
      }
      if (theme !== undefined) {
        updateFields.push('theme = ?');
        updateValues.push(String(theme));
      }
      if (avatarDataurl !== undefined) {
        updateFields.push('avatar_dataurl = ?');
        updateValues.push(avatarDataurl ? String(avatarDataurl) : null);
      }

      if (updateFields.length === 0) {
        return res.status(400).json({ error: '没有要更新的字段' });
      }

      updateValues.push(payload.id);

      // 使用 INSERT ... ON DUPLICATE KEY UPDATE 确保设置存在
      const insertFields = ['user_id'];
      const insertValues: any[] = [payload.id];
      const insertPlaceholders = ['?'];

      if (language !== undefined) {
        insertFields.push('language');
        insertValues.push(String(language));
        insertPlaceholders.push('?');
      }
      if (theme !== undefined) {
        insertFields.push('theme');
        insertValues.push(String(theme));
        insertPlaceholders.push('?');
      }
      if (avatarDataurl !== undefined) {
        insertFields.push('avatar_dataurl');
        insertValues.push(avatarDataurl ? String(avatarDataurl) : null);
        insertPlaceholders.push('?');
      }

      await pool.query(
        `INSERT INTO user_settings (${insertFields.join(', ')}) VALUES (${insertPlaceholders.join(', ')}) 
         ON DUPLICATE KEY UPDATE ${updateFields.join(', ')}`,
        [...insertValues, ...updateValues],
      );

      logger.debug('更新用户设置', { userId: payload.id });
      res.json({ ok: true });
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('更新用户设置失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });
}
