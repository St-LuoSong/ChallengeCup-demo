import type { Application } from 'express';
import { pool } from '../../../config/db.js';
import logger from '../../../middlewares/logger.ts';
import { requireAuth, getUserFromRequest } from '../../../middlewares/auth.ts';

// 统一注册游戏错题相关 API
export function registerGameWrongQuestionRoutes(app: Application) {
  // 获取用户错题集
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.get('/api/game/wrong-questions', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    try {
      const [rows] = await pool.query(
        'SELECT id, question_id, mode, level_id, question_index, question_text, options_json, correct_index, correct_text, user_index, user_text, explanation, created_at FROM user_wrong_questions WHERE user_id = ? ORDER BY created_at DESC',
        [payload.id],
      );
      // @ts-expect-error TS(2339): Property 'map' does not exist on type 'QueryResult<any>'
      const result = rows.map((row: any) => ({
        id: row.question_id || `wrong-${row.id}`,
        mode: row.mode,
        levelId: row.level_id,
        index: row.question_index,
        question: row.question_text,
        options: JSON.parse(row.options_json || '[]'),
        correctIndex: row.correct_index,
        correctText: row.correct_text,
        userIndex: row.user_index,
        userText: row.user_text,
        explanation: row.explanation || '',
        timestamp: row.created_at.toISOString(),
      }));
      logger.debug('获取用户错题集', { userId: payload.id, count: result.length });
      res.json(result);
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('获取错题集失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // 保存错题
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.post('/api/game/wrong-questions', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    try {
      const { questionId, mode, levelId, questionIndex, question, options, correctIndex, correctText, userIndex, userText, explanation } = req.body || {};

      if (!questionId || !mode || !question || !options || correctIndex === undefined || userIndex === undefined) {
        return res.status(400).json({ error: '缺少必要字段' });
      }

      // 检查是否已存在相同的错题（同一用户、同一问题ID、同一模式）
      const [existing] = await pool.query(
        'SELECT id FROM user_wrong_questions WHERE user_id = ? AND question_id = ? AND mode = ?',
        [payload.id, questionId, mode],
      );

      // @ts-expect-error TS(2339): Property 'length' does not exist on type 'QueryResult<any>'
      if (existing.length > 0) {
        // 更新现有错题记录
        await pool.query(
          'UPDATE user_wrong_questions SET question_text = ?, options_json = ?, correct_index = ?, correct_text = ?, user_index = ?, user_text = ?, explanation = ?, created_at = CURRENT_TIMESTAMP WHERE id = ?',
          // @ts-expect-error TS(7053): Element implicitly has an 'any' type because expression of type '0' can't be used to index type 'QueryResult<any>'
          [question, JSON.stringify(options), correctIndex, correctText || '', userIndex, userText || '', explanation || '', existing[0].id],
        );
      } else {
        // 插入新错题记录
        await pool.query(
          'INSERT INTO user_wrong_questions (user_id, question_id, mode, level_id, question_index, question_text, options_json, correct_index, correct_text, user_index, user_text, explanation) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [payload.id, questionId, mode, levelId || null, questionIndex || null, question, JSON.stringify(options), correctIndex, correctText || '', userIndex, userText || '', explanation || ''],
        );
      }

      res.json({ ok: true });
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('保存错题失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // 删除错题
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.delete('/api/game/wrong-questions/:id', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    try {
      const questionId = req.params.id;
      const [result] = await pool.query(
        'DELETE FROM user_wrong_questions WHERE user_id = ? AND (question_id = ? OR id = ?)',
        [payload.id, questionId, parseInt(questionId) || 0],
      );
      // @ts-expect-error TS(2339): Property 'affectedRows' does not exist on type 'QueryResult<any>'
      if (result.affectedRows === 0) {
        return res.status(404).json({ error: '错题不存在或无权限' });
      }
      res.json({ ok: true });
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('删除错题失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });
}
