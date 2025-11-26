import type { Application } from 'express';
import { pool } from '../../../config/db.js';
import logger from '../../../middlewares/logger.ts';
import { requireAuth, getUserFromRequest } from '../../../middlewares/auth.ts';

// 统一注册游戏签到相关 API
export function registerGameCheckinsRoutes(app: Application) {
  // 获取用户签到记录
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.get('/api/game/checkins', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    try {
      const { year, month } = req.query || {};
      let query = 'SELECT checkin_date, gold_reward, streak_days FROM user_checkins WHERE user_id = ?';
      const params = [payload.id];

      if (year && month) {
        query += ' AND YEAR(checkin_date) = ? AND MONTH(checkin_date) = ?';
        // @ts-expect-error TS(2345): Argument of type 'string | ParsedQs | (string | Pa... Remove this comment to see the full error message
        params.push(parseInt(year), parseInt(month));
      }

      query += ' ORDER BY checkin_date DESC';

      const [rows] = await pool.query(query, params);
      // @ts-expect-error TS(2339): Property 'map' does not exist on type 'QueryResult... Remove this comment to see the full error message
      const result = rows.map((row: any) => ({
        date: row.checkin_date.toISOString().split('T')[0],
        gold: row.gold_reward,
        streak: row.streak_days
      }));
      logger.debug('获取用户签到记录', { userId: payload.id, count: result.length });
      res.json(result);
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('获取签到记录失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // 执行签到
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.post('/api/game/checkin', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    try {
      const { date, goldReward, streakDays } = req.body || {};
      const checkinDate = date || new Date().toISOString().split('T')[0];

      // 检查今天是否已签到
      const [existing] = await pool.query(
        'SELECT id FROM user_checkins WHERE user_id = ? AND checkin_date = ?',
        [payload.id, checkinDate]
      );

      // @ts-expect-error TS(2339): Property 'length' does not exist on type 'QueryRes... Remove this comment to see the full error message
      if (existing.length > 0) {
        return res.status(409).json({ error: '今日已签到' });
      }

      // 计算连续签到天数
      const yesterday = new Date(checkinDate);
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split('T')[0];

      const [yesterdayCheckin] = await pool.query(
        'SELECT streak_days FROM user_checkins WHERE user_id = ? AND checkin_date = ?',
        [payload.id, yesterdayStr]
      );

      // @ts-expect-error TS(2339): Property 'length' does not exist on type 'QueryRes... Remove this comment to see the full error message
      const currentStreak = yesterdayCheckin.length > 0 ? yesterdayCheckin[0].streak_days + 1 : 1;
      const finalStreak = streakDays || currentStreak;
      const finalGold = goldReward || 10;

      await pool.query(
        'INSERT INTO user_checkins (user_id, checkin_date, gold_reward, streak_days) VALUES (?, ?, ?, ?)',
        [payload.id, checkinDate, finalGold, finalStreak]
      );

      // 更新用户游戏数据中的金币
      await pool.query(
        'INSERT INTO user_game_data (user_id, current_gold, total_gold) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE current_gold = current_gold + ?, total_gold = total_gold + ?',
        [payload.id, finalGold, finalGold, finalGold, finalGold]
      );

      res.json({ ok: true, gold: finalGold, streak: finalStreak });
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      if (e?.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: '今日已签到' });
      }
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('签到失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });
}

