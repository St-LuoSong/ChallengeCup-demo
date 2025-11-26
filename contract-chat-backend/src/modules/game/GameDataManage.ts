import type { Application } from 'express';
import { pool } from '../../../config/db.js';
import logger from '../../../middlewares/logger.ts';
import { requireAuth, getUserFromRequest } from '../../../middlewares/auth.ts';

// 统一注册用户游戏数据相关 API
export function registerGameDataRoutes(app: Application) {
  // 获取用户游戏数据
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.get('/api/game/data', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    try {
      const [rows] = await pool.query(
        'SELECT total_gold, current_gold, stamina, stamina_recovery_time, abilities_json, level_progress_json, quiz_daily_gold_json FROM user_game_data WHERE user_id = ?',
        [payload.id]
      );

      // @ts-expect-error TS(2339): Property 'length' does not exist on type 'QueryRes... Remove this comment to see the full error message
      if (rows.length === 0) {
        // 初始化用户游戏数据
        await pool.query(
          'INSERT INTO user_game_data (user_id, total_gold, current_gold, stamina, stamina_recovery_time, abilities_json, level_progress_json, quiz_daily_gold_json) VALUES (?, 0, 0, 220, ?, ?, ?, ?)',
          [payload.id, Date.now(), '{}', '{}', '{}']
        );
        return res.json({
          totalGold: 0,
          currentGold: 0,
          stamina: 220,
          staminaRecoveryTime: Date.now(),
          abilities: {},
          levelProgress: {},
          quizDailyGold: {}
        });
      }

      // @ts-expect-error TS(7053): Element implicitly has an 'any' type because expre... Remove this comment to see the full error message
      const row = rows[0];
      res.json({
        totalGold: row.total_gold || 0,
        currentGold: row.current_gold || 0,
        stamina: row.stamina !== null ? row.stamina : 220,
        staminaRecoveryTime: row.stamina_recovery_time || Date.now(),
        abilities: JSON.parse(row.abilities_json || '{}'),
        levelProgress: JSON.parse(row.level_progress_json || '{}'),
        quizDailyGold: JSON.parse(row.quiz_daily_gold_json || '{}')
      });
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('获取游戏数据失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // 更新用户游戏数据
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.put('/api/game/data', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    try {
      const { totalGold, currentGold, stamina, staminaRecoveryTime, abilities, levelProgress, quizDailyGold } = req.body || {};

      const updateFields = [];
      const updateValues = [];

      if (totalGold !== undefined) {
        updateFields.push('total_gold = ?');
        updateValues.push(totalGold);
      }
      if (currentGold !== undefined) {
        updateFields.push('current_gold = ?');
        updateValues.push(currentGold);
      }
      if (stamina !== undefined) {
        updateFields.push('stamina = ?');
        updateValues.push(stamina);
      }
      if (staminaRecoveryTime !== undefined) {
        updateFields.push('stamina_recovery_time = ?');
        updateValues.push(staminaRecoveryTime);
      }
      if (abilities !== undefined) {
        updateFields.push('abilities_json = ?');
        updateValues.push(JSON.stringify(abilities));
      }
      if (levelProgress !== undefined) {
        updateFields.push('level_progress_json = ?');
        updateValues.push(JSON.stringify(levelProgress));
      }
      if (quizDailyGold !== undefined) {
        updateFields.push('quiz_daily_gold_json = ?');
        updateValues.push(JSON.stringify(quizDailyGold));
      }

      if (updateFields.length === 0) {
        return res.status(400).json({ error: '没有要更新的字段' });
      }

      updateValues.push(payload.id);

      await pool.query(
        `UPDATE user_game_data SET ${updateFields.join(', ')} WHERE user_id = ?`,
        updateValues
      );

      res.json({ ok: true });
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('更新游戏数据失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });
}

