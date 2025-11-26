import type { Application } from 'express';
import { pool } from '../../../config/db.js';
import logger from '../../../middlewares/logger.ts';
import { getUserFromRequest } from '../../../middlewares/auth.ts';

// 统一注册聊天历史会话相关 API（/api/chat/sessions*）
export function registerAiTalkHistoryRoutes(app: Application) {
  // 获取用户聊天历史会话列表（支持游客模式，返回空数组）
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.get('/api/chat/sessions', async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) {
      // 游客模式，返回空数组
      return res.json([]);
    }

    try {
      const [rows] = await pool.query(
        'SELECT id, messages_json, created_at FROM user_chat_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 100',
        [payload.id]
      );

      // @ts-expect-error TS(2339): Property 'map' does not exist on type 'QueryResult<any>'
      const sessions = rows.map((row: any) => {
        let messages = [];
        try {
          messages = JSON.parse(row.messages_json || '[]');
        } catch (e) {
          // @ts-expect-error TS(2571): Object is of type 'unknown'.
          logger.error('解析聊天消息失败', { sessionId: row.id, error: e.message });
        }

        // 从第一条用户消息中提取标题
        const firstUserMessage = messages.find((msg: any) => msg.role === 'user');
        let title = '未命名对话';
        if (firstUserMessage && firstUserMessage.content) {
          const content = Array.isArray(firstUserMessage.content)
            ? firstUserMessage.content[0]?.text || ''
            : firstUserMessage.content;
          title = content.substring(0, 30) + (content.length > 30 ? '...' : '');
        }

        return {
          id: row.id,
          title: title,
          messages: messages.map((msg: any) => ({
            sender: msg.role === 'user' ? 'user' : 'ai',
            text: Array.isArray(msg.content) ? msg.content[0]?.text || '' : msg.content || '',
            timestamp: row.created_at.getTime()
          })),
          timestamp: row.created_at.getTime()
        };
      });

      logger.debug('获取用户聊天会话', { userId: payload.id, count: sessions.length });
      res.json(sessions);
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('获取聊天会话失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // 保存聊天会话（支持游客模式，游客数据不保存）
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.post('/api/chat/sessions', async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) {
      // 游客模式，不保存数据，直接返回成功
      return res.json({ ok: true, sessionId: null, message: '游客模式，数据未保存' });
    }

    try {
      const { sessionId, messages } = req.body || {};

      if (!messages || !Array.isArray(messages)) {
        return res.status(400).json({ error: '消息格式错误' });
      }

      // 转换前端消息格式到API格式
      const apiMessages = messages.map(msg => {
        if (msg.sender === 'user') {
          return {
            role: 'user',
            content: [{ type: 'text', text: msg.text }]
          };
        } else {
          return {
            role: 'assistant',
            content: msg.text
          };
        }
      });

      if (sessionId) {
        // 更新现有会话
        const [existing] = await pool.query(
          'SELECT id FROM user_chat_history WHERE id = ? AND user_id = ?',
          [sessionId, payload.id]
        );

        // @ts-expect-error TS(2339): Property 'length' does not exist on type 'QueryResult<any>'
        if (existing.length === 0) {
          return res.status(404).json({ error: '会话不存在或无权限' });
        }

        await pool.query(
          'UPDATE user_chat_history SET messages_json = ?, created_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?',
          [JSON.stringify(apiMessages), sessionId, payload.id]
        );

        logger.debug('更新聊天会话', { userId: payload.id, sessionId: sessionId });
        res.json({ ok: true, sessionId: sessionId });
      } else {
        // 创建新会话
        const [result] = await pool.query(
          'INSERT INTO user_chat_history (user_id, messages_json) VALUES (?, ?)',
          [payload.id, JSON.stringify(apiMessages)]
        );

        // @ts-expect-error TS(2339): Property 'insertId' does not exist on type 'QueryResult<any>'
        logger.debug('创建聊天会话', { userId: payload.id, sessionId: result.insertId });
        // @ts-expect-error TS(2339): Property 'insertId' does not exist on type 'QueryResult<any>'
        res.json({ ok: true, sessionId: result.insertId });
      }
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('保存聊天会话失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // 删除聊天会话（支持游客模式）
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.delete('/api/chat/sessions/:id', async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) {
      // 游客模式，直接返回成功（因为数据本来就没保存）
      return res.json({ ok: true });
    }

    try {
      const sessionId = Number(req.params.id);
      if (!sessionId) return res.status(400).json({ error: '缺少会话ID' });

      const [result] = await pool.query(
        'DELETE FROM user_chat_history WHERE id = ? AND user_id = ?',
        [sessionId, payload.id]
      );

      // @ts-expect-error TS(2339): Property 'affectedRows' does not exist on type 'QueryResult<any>'
      if (result.affectedRows === 0) {
        logger.warn('尝试删除其他用户的会话', { userId: payload.id, sessionId: sessionId });
        return res.status(404).json({ error: '会话不存在或无权限' });
      }

      logger.debug('删除聊天会话', { userId: payload.id, sessionId: sessionId });
      res.json({ ok: true });
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('删除聊天会话失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });
}

