import type { Application } from 'express';
import { pool } from '../../../config/db.js';
import logger from '../../../middlewares/logger.ts';
import { requireAuth, getUserFromRequest } from '../../../middlewares/auth.ts';
import { friendInviteLimiter } from '../InitConfigAPIs/globalMiddlewares.ts';

// 清理过期的好友邀请（12小时）
export async function cleanupExpiredInvitations() {
  try {
    const [result] = await pool.query(`
      DELETE FROM friend_invitations 
      WHERE status = 'pending' 
      AND created_at < DATE_SUB(NOW(), INTERVAL 12 HOUR)
    `);

    // @ts-expect-error TS(2339): Property 'affectedRows' does not exist on type 'Qu... Remove this comment to see the full error message
    if (result.affectedRows > 0) {
      // @ts-expect-error TS(2339): Property 'affectedRows' does not exist on type 'Qu... Remove this comment to see the full error message
      logger.info('清理过期好友邀请', { deletedCount: result.affectedRows });
    }
  } catch (e) {
    // @ts-expect-error TS(2571): Object is of type 'unknown'.
    logger.error('清理过期好友邀请失败', { error: e.message });
  }
}

// 注册好友邀请清理定时任务（每小时一次，并在服务器启动时立即执行一次）
export function registerFriendInvitationCleanupTask() {
  // 每小时执行一次清理任务
  setInterval(() => {
    cleanupExpiredInvitations();
  }, 60 * 60 * 1000); // 1小时

  // 服务器启动时立即执行一次
  cleanupExpiredInvitations();
}

// 统一注册好友相关 API
export function registerFriendRoutes(app: Application) {
  // 获取好友列表（支持分页）
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.get('/api/friends/list', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    try {
      // @ts-expect-error TS(2345)
      const page = parseInt(req.query.page) || 1;
      // @ts-expect-error TS(2345)
      const pageSize = parseInt(req.query.pageSize) || 10;
      const offset = (page - 1) * pageSize;

      const [friends] = await pool.query(
        `
      SELECT * FROM (
        SELECT 
          f.id as friendship_id,
          f.friend_id as user_id,
          u.id,
          u.username,
          u.avatar_url,
          u.college_id,
          f.created_at as friend_since,
          f.updated_at as last_interaction
        FROM friendships f
        INNER JOIN users u ON f.friend_id = u.id
        WHERE f.user_id = ? AND f.status = 'accepted'
        
        UNION
        
        SELECT 
          f.id as friendship_id,
          f.user_id as user_id,
          u.id,
          u.username,
          u.avatar_url,
          u.college_id,
          f.created_at as friend_since,
          f.updated_at as last_interaction
        FROM friendships f
        INNER JOIN users u ON f.user_id = u.id
        WHERE f.friend_id = ? AND f.status = 'accepted'
      ) AS combined_friends
      ORDER BY friend_since DESC, last_interaction DESC
      LIMIT ? OFFSET ?
    `,
        [payload.id, payload.id, pageSize, offset],
      );

      const [countResult] = await pool.query(
        `
      SELECT COUNT(*) as total
      FROM friendships
      WHERE (user_id = ? OR friend_id = ?) AND status = 'accepted'
    `,
        [payload.id, payload.id],
      );

      // @ts-expect-error TS(7053)
      const total = countResult[0]?.total || 0;

      // @ts-expect-error TS(2339)
      const friendUserIds = friends.map((f: any) => f.user_id);
      let gameDataMap: Record<string, { maxLevel: number }> = {};
      if (friendUserIds.length > 0) {
        const placeholders = friendUserIds.map(() => '?').join(',');
        const [gameDataRows] = await pool.query(
          `
        SELECT user_id, level_progress_json
        FROM user_game_data
        WHERE user_id IN (${placeholders})
      `,
          friendUserIds,
        );

        // @ts-expect-error TS(2339)
        gameDataRows.forEach((row: any) => {
          try {
            const levelProgress = JSON.parse(row.level_progress_json || '{}');
            let maxLevel = 0;
            for (const levelId in levelProgress) {
              if (levelProgress[levelId].completed) {
                maxLevel = Math.max(maxLevel, parseInt(levelId) || 0);
              }
            }
            gameDataMap[row.user_id] = { maxLevel };
          } catch (e) {
            gameDataMap[row.user_id] = { maxLevel: 0 };
          }
        });
      }

      // @ts-expect-error TS(2339)
      const result = friends.map((friend: any) => ({
        id: friend.user_id,
        username: friend.username,
        avatarUrl: friend.avatar_url,
        collegeId: friend.college_id,
        friendSince: friend.friend_since,
        lastInteraction: friend.last_interaction,
        maxLevel: gameDataMap[friend.user_id]?.maxLevel || 0,
      }));

      res.json({
        friends: result,
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.ceil(total / pageSize),
        },
      });
    } catch (e) {
      // @ts-expect-error TS(2571)
      logger.error('获取好友列表失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // 搜索用户（用于邀请好友）
  // @ts-expect-error TS(7030)
  app.get('/api/friends/search', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    try {
      const keyword = req.query.keyword || '';
      // @ts-expect-error TS(2345)
      const limit = parseInt(req.query.limit) || 20;

      // @ts-expect-error TS(2339)
      if (!keyword || keyword.trim().length === 0) {
        return res.json({ users: [] });
      }

      const [users] = await pool.query(
        `
      SELECT 
        u.id,
        u.username,
        u.avatar_url,
        u.college_id,
        CASE 
          WHEN (f1.id IS NOT NULL OR f1_reverse.id IS NOT NULL) THEN 'friend'
          WHEN f2.id IS NOT NULL THEN 'invited'
          ELSE 'none'
        END as relationship_status
      FROM users u
      LEFT JOIN friendships f1 ON f1.user_id = ? AND f1.friend_id = u.id AND f1.status = 'accepted'
      LEFT JOIN friendships f1_reverse ON f1_reverse.user_id = u.id AND f1_reverse.friend_id = ? AND f1_reverse.status = 'accepted'
      LEFT JOIN friend_invitations f2 ON f2.inviter_id = ? AND f2.invitee_id = u.id AND f2.status = 'pending'
      WHERE u.id != ? 
        AND (u.username LIKE ? OR u.college_id LIKE ?)
      LIMIT ?
    `,
        [payload.id, payload.id, payload.id, payload.id, `%${keyword}%`, `%${keyword}%`, limit],
      );

      // @ts-expect-error TS(2339)
      const result = users.map((user: any) => ({
        id: user.id,
        username: user.username,
        avatarUrl: user.avatar_url,
        collegeId: user.college_id,
        relationshipStatus: user.relationship_status,
      }));

      res.json({ users: result });
    } catch (e) {
      // @ts-expect-error TS(2571)
      logger.error('搜索用户失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // 发送好友邀请
  // @ts-expect-error TS(7030)
  app.post('/api/friends/invite', requireAuth, friendInviteLimiter, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    try {
      const { inviteeId, message } = req.body || {};

      const inviteeIdNum = parseInt(inviteeId);
      if (!inviteeIdNum || isNaN(inviteeIdNum) || inviteeIdNum === payload.id) {
        return res.status(400).json({ error: '无效的用户ID' });
      }

      logger.info('发送好友邀请请求', {
        inviterId: payload.id,
        inviteeId: inviteeIdNum,
        inviteeIdOriginal: inviteeId,
        message: message,
      });

      const [userRows] = await pool.query('SELECT id FROM users WHERE id = ?', [inviteeIdNum]);
      // @ts-expect-error TS(2339)
      if (userRows.length === 0) {
        return res.status(404).json({ error: '用户不存在' });
      }

      const [friendRows] = await pool.query(
        'SELECT id FROM friendships WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)) AND status = "accepted"',
        [payload.id, inviteeIdNum, inviteeIdNum, payload.id],
      );
      // @ts-expect-error TS(2339)
      if (friendRows.length > 0) {
        return res.status(400).json({ error: '已经互为好友了' });
      }

      const [myInviteRows] = await pool.query(
        'SELECT id, status FROM friend_invitations WHERE inviter_id = ? AND invitee_id = ?',
        [payload.id, inviteeIdNum],
      );
      // @ts-expect-error TS(2339)
      if (myInviteRows.length > 0) {
        // @ts-expect-error TS(7053)
        const existingInvite = myInviteRows[0];
        if (existingInvite.status === 'pending') {
          return res.status(400).json({ error: '已发送过邀请，请等待对方处理' });
        }
        if (existingInvite.status === 'rejected' || existingInvite.status === 'cancelled') {
          await pool.query(
            'UPDATE friend_invitations SET status = "pending", message = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [message || null, existingInvite.id],
          );
          logger.info('好友邀请已重新发送', {
            inviterId: payload.id,
            inviteeId: inviteeIdNum,
            invitationId: existingInvite.id,
          });
          return res.json({ ok: true, message: '邀请已发送' });
        }
        if (existingInvite.status === 'accepted') {
          const [recheckFriendRows] = await pool.query(
            'SELECT id FROM friendships WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)) AND status = "accepted"',
            [payload.id, inviteeIdNum, inviteeIdNum, payload.id],
          );
          // @ts-expect-error TS(2339)
          if (recheckFriendRows.length > 0) {
            return res.status(400).json({ error: '已经互为好友了' });
          }
          logger.warn('发现数据不一致：邀请状态为accepted但好友关系不存在', {
            inviterId: payload.id,
            inviteeId: inviteeIdNum,
            invitationId: existingInvite.id,
          });
          await pool.query(
            'UPDATE friend_invitations SET status = "pending", message = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [message || null, existingInvite.id],
          );
          logger.info('好友邀请已重新发送（修复数据不一致）', {
            inviterId: payload.id,
            inviteeId: inviteeIdNum,
            invitationId: existingInvite.id,
          });
          return res.json({ ok: true, message: '邀请已发送' });
        }
        logger.warn('遇到未知的邀请状态', {
          inviterId: payload.id,
          inviteeId: inviteeIdNum,
          invitationId: existingInvite.id,
          status: existingInvite.status,
        });
        await pool.query(
          'UPDATE friend_invitations SET status = "pending", message = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [message || null, existingInvite.id],
        );
        return res.json({ ok: true, message: '邀请已发送' });
      }

      const [theirInviteRows] = await pool.query(
        'SELECT id FROM friend_invitations WHERE inviter_id = ? AND invitee_id = ? AND status = "pending"',
        [inviteeIdNum, payload.id],
      );
      // @ts-expect-error TS(2339)
      if (theirInviteRows.length > 0) {
        logger.info('对方已发送过邀请', {
          inviterId: payload.id,
          inviteeId: inviteeIdNum,
        });
        return res.status(400).json({ error: '对方已发送过邀请，请前往邀请列表处理' });
      }

      const [insertResult] = await pool.query(
        'INSERT INTO friend_invitations (inviter_id, invitee_id, message, status) VALUES (?, ?, ?, "pending")',
        [payload.id, inviteeIdNum, message || null],
      );

      logger.info('好友邀请已发送', {
        inviterId: payload.id,
        inviteeId: inviteeIdNum,
        // @ts-expect-error TS(2339)
        invitationId: insertResult.insertId,
        message: message,
      });

      const [verifyRows] = await pool.query(
        'SELECT id, inviter_id, invitee_id, status FROM friend_invitations WHERE id = ?',
        // @ts-expect-error TS(2339)
        [insertResult.insertId],
      );
      // @ts-expect-error TS(2339)
      if (verifyRows.length > 0) {
        logger.info('验证邀请记录', {
          // @ts-expect-error TS(7053)
          invitationId: verifyRows[0].id,
          // @ts-expect-error TS(7053)
          inviterId: verifyRows[0].inviter_id,
          // @ts-expect-error TS(7053)
          inviteeId: verifyRows[0].invitee_id,
          // @ts-expect-error TS(7053)
          status: verifyRows[0].status,
        });
      }

      res.json({ ok: true, message: '邀请已发送' });
    } catch (e) {
      // @ts-expect-error TS(2571)
      if (e.code === 'ER_DUP_ENTRY') {
        const [checkRows] = await pool.query(
          'SELECT id, status FROM friend_invitations WHERE inviter_id = ? AND invitee_id = ?',
          [payload.id, parseInt(req.body?.inviteeId)],
        );
        // @ts-expect-error TS(2339)
        if (checkRows.length > 0) {
          // @ts-expect-error TS(7053)
          const existingInvite = checkRows[0];
          if (existingInvite.status === 'pending') {
            return res.status(400).json({ error: '已发送过邀请，请等待对方处理' });
          }
          await pool.query(
            'UPDATE friend_invitations SET status = "pending", message = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [req.body?.message || null, existingInvite.id],
          );
          return res.json({ ok: true, message: '邀请已发送' });
        }
        return res.status(400).json({ error: '已发送过邀请' });
      }
      // @ts-expect-error TS(2571)
      logger.error('发送好友邀请失败', { error: e.message, userId: payload.id, stack: e.stack });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // 获取好友邀请列表（收到的邀请）
  // @ts-expect-error TS(7030)
  app.get('/api/friends/invitations/received', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    try {
      await pool.query(
        `
      DELETE FROM friend_invitations 
      WHERE status = 'pending' 
      AND created_at < DATE_SUB(NOW(), INTERVAL 12 HOUR)
    `,
      );

      // @ts-expect-error TS(2345)
      const userId = parseInt(payload.id);
      if (isNaN(userId)) {
        logger.error('无效的用户ID类型', { userId: payload.id, userIdType: typeof payload.id });
        return res.status(400).json({ error: '无效的用户ID' });
      }

      const [invitations] = await pool.query(
        `
      SELECT 
        fi.id,
        fi.inviter_id,
        fi.invitee_id,
        fi.message,
        fi.status,
        fi.created_at,
        u.username,
        u.avatar_url,
        u.college_id
      FROM friend_invitations fi
      INNER JOIN users u ON fi.inviter_id = u.id
      WHERE fi.invitee_id = ? AND fi.status = 'pending'
      ORDER BY fi.created_at DESC
    `,
        [userId],
      );

      logger.info('获取好友邀请列表', {
        userId: userId,
        userIdOriginal: payload.id,
        userIdType: typeof payload.id,
        // @ts-expect-error TS(2339)
        count: invitations.length,
        // @ts-expect-error TS(2339)
        invitations: invitations.map((inv: any) => ({
          id: inv.id,
          inviterId: inv.inviter_id,
          inviteeId: inv.invitee_id,
          inviteeIdType: typeof inv.invitee_id,
          status: inv.status,
          createdAt: inv.created_at,
        })),
      });

      const [allInvites] = await pool.query(
        'SELECT id, inviter_id, invitee_id, status FROM friend_invitations WHERE invitee_id = ?',
        [userId],
      );
      logger.info('所有邀请记录（用于调试）', {
        userId: userId,
        userIdOriginal: payload.id,
        // @ts-expect-error TS(2339)
        allCount: allInvites.length,
        // @ts-expect-error TS(2339)
        allInvites: allInvites.map((inv: any) => ({
          id: inv.id,
          inviterId: inv.inviter_id,
          inviteeId: inv.invitee_id,
          inviteeIdType: typeof inv.invitee_id,
          status: inv.status,
        })),
      });

      // @ts-expect-error TS(2339)
      const result = invitations.map((inv: any) => ({
        id: inv.id,
        inviterId: inv.inviter_id,
        inviterUsername: inv.username,
        inviterAvatarUrl: inv.avatar_url,
        inviterCollegeId: inv.college_id,
        message: inv.message,
        status: inv.status,
        createdAt: inv.created_at,
      }));

      res.json({ invitations: result });
    } catch (e) {
      // @ts-expect-error TS(2571)
      logger.error('获取好友邀请列表失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // 处理好友邀请（接受/拒绝）
  // @ts-expect-error TS(7030)
  app.post('/api/friends/invitations/:id/respond', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    try {
      const invitationId = parseInt(req.params.id);
      const { action } = req.body || {};

      if (!['accept', 'reject'].includes(action)) {
        return res.status(400).json({ error: '无效的操作' });
      }

      const [invitations] = await pool.query(
        'SELECT * FROM friend_invitations WHERE id = ? AND invitee_id = ? AND status = "pending"',
        [invitationId, payload.id],
      );

      // @ts-expect-error TS(2339)
      if (invitations.length === 0) {
        return res.status(404).json({ error: '邀请不存在或已处理' });
      }

      // @ts-expect-error TS(7053)
      const invitation = invitations[0];

      if (action === 'accept') {
        await pool.query(
          'UPDATE friend_invitations SET status = "accepted", updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [invitationId],
        );

        const [existing1] = await pool.query(
          'SELECT id FROM friendships WHERE user_id = ? AND friend_id = ?',
          [payload.id, invitation.inviter_id],
        );
        const [existing2] = await pool.query(
          'SELECT id FROM friendships WHERE user_id = ? AND friend_id = ?',
          [invitation.inviter_id, payload.id],
        );

        // @ts-expect-error TS(2339)
        if (existing1.length === 0) {
          await pool.query(
            'INSERT INTO friendships (user_id, friend_id, status, created_at) VALUES (?, ?, "accepted", CURRENT_TIMESTAMP)',
            [payload.id, invitation.inviter_id],
          );
        }
        // @ts-expect-error TS(2339)
        if (existing2.length === 0) {
          await pool.query(
            'INSERT INTO friendships (user_id, friend_id, status, created_at) VALUES (?, ?, "accepted", CURRENT_TIMESTAMP)',
            [invitation.inviter_id, payload.id],
          );
        }

        logger.info('好友关系已建立', {
          userId1: payload.id,
          userId2: invitation.inviter_id,
          invitationId: invitationId,
        });

        res.json({
          ok: true,
          message: '已接受好友邀请',
          friendId: invitation.inviter_id,
        });
      } else {
        await pool.query(
          'UPDATE friend_invitations SET status = "rejected", updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [invitationId],
        );
        res.json({ ok: true, message: '已拒绝好友邀请' });
      }
    } catch (e) {
      // @ts-expect-error TS(2571)
      logger.error('处理好友邀请失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // 删除好友
  // @ts-expect-error TS(7030)
  app.delete('/api/friends/:friendId', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    try {
      const friendId = parseInt(req.params.friendId);

      const [existing] = await pool.query(
        'SELECT id FROM friendships WHERE ((user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)) AND status = "accepted"',
        [payload.id, friendId, friendId, payload.id],
      );

      // @ts-expect-error TS(2339)
      if (existing.length === 0) {
        return res.status(404).json({ error: '好友关系不存在' });
      }

      const [result] = await pool.query(
        'DELETE FROM friendships WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)',
        [payload.id, friendId, friendId, payload.id],
      );

      await pool.query(
        'DELETE FROM friend_invitations WHERE (inviter_id = ? AND invitee_id = ?) OR (inviter_id = ? AND invitee_id = ?)',
        [payload.id, friendId, friendId, payload.id],
      );

      logger.info('好友关系已删除', {
        userId: payload.id,
        friendId: friendId,
        // @ts-expect-error TS(2339)
        deletedRows: result.affectedRows,
      });

      res.json({ ok: true, message: '已删除好友' });
    } catch (e) {
      // @ts-expect-error TS(2571)
      logger.error('删除好友失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });
}
