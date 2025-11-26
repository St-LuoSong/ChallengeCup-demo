import type { Application } from 'express';
import { pool } from '../../../config/db.js';
import logger from '../../../middlewares/logger.ts';
import { requireAuth, getUserFromRequest } from '../../../middlewares/auth.ts';

// 分享链接访问页面（公开，无需登录）
export async function handleShareLinkVisit(req: any, res: any) {
  try {
    const { code } = req.params;
    const [rows] = await pool.query(
      'SELECT title, url, description, expires_at FROM user_share_links WHERE share_code = ?',
      [code]
    );

    // @ts-expect-error TS(2339): Property 'length' does not exist on type 'QueryRes... Remove this comment to see the full error message
    if (rows.length === 0) {
      return res.status(404).send(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <title>分享链接不存在</title>
          <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet">
        </head>
        <body class="d-flex align-items-center justify-content-center" style="min-height: 100vh;">
          <div class="text-center">
            <h1 class="text-danger">404</h1>
            <p>分享链接不存在或已失效</p>
          </div>
        </body>
        </html>
      `);
    }

    // @ts-expect-error TS(7053): Element implicitly has an 'any' type because expre... Remove this comment to see the full error message
    const link = rows[0];

    // 检查是否过期
    if (link.expires_at && new Date(link.expires_at) < new Date()) {
      return res.status(410).send(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <title>分享链接已过期</title>
          <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet">
        </head>
        <body class="d-flex align-items-center justify-content-center" style="min-height: 100vh;">
          <div class="text-center">
            <h1 class="text-warning">链接已过期</h1>
            <p>该分享链接已过期，无法访问</p>
          </div>
        </body>
        </html>
      `);
    }

    // 增加访问次数
    await pool.query(
      'UPDATE user_share_links SET access_count = access_count + 1 WHERE share_code = ?',
      [code]
    );

    // 返回跳转页面
    res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta http-equiv="refresh" content="3;url=${link.url}">
        <title>${link.title}</title>
        <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet">
        <style>
          body { 
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          .share-card {
            max-width: 500px;
            background: white;
            border-radius: 16px;
            box-shadow: 0 8px 32px rgba(0,0,0,0.2);
          }
        </style>
      </head>
      <body>
        <div class="share-card p-5 text-center">
          <div class="mb-4">
            <div class="spinner-border text-primary" role="status">
              <span class="visually-hidden">加载中...</span>
            </div>
          </div>
          <h3 class="mb-3">${link.title}</h3>
          ${link.description ? `<p class="text-muted mb-3">${link.description}</p>` : ''}
          <p class="mb-4">正在跳转到目标链接...</p>
          <p class="text-muted small">如果页面没有自动跳转，请<a href="${link.url}" class="text-decoration-none">点击这里</a></p>
        </div>
        <script>
          setTimeout(function() {
            window.location.href = '${link.url}';
          }, 3000);
        </script>
      </body>
      </html>
    `);
  } catch (e) {
    // @ts-expect-error TS(2571): Object is of type 'unknown'.
    logger.error('访问分享链接失败', { error: e.message, code: req.params.code });
    res.status(500).send('服务器错误');
  }
}

// 分享链接 API（列表/创建/删除/公开访问）
function generateShareCode() {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

export function registerShareLinkApiRoutes(app: Application) {
  // 获取用户分享链接列表
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.get('/api/user/share-links', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    try {
      const [rows] = await pool.query(
        `SELECT id, share_code, title, url, description, access_count, expires_at, created_at 
         FROM user_share_links 
         WHERE user_id = ? 
         ORDER BY created_at DESC`,
        [payload.id],
      );

      // @ts-expect-error TS(2339): Property 'map' does not exist on type 'QueryResult... Remove this comment to see the full error message
      const links = rows.map((row: any) => ({
        id: row.id,
        shareCode: row.share_code,
        title: row.title,
        url: row.url,
        description: row.description || '',
        accessCount: row.access_count || 0,
        expiresAt: row.expires_at ? row.expires_at.toISOString() : null,
        createdAt: row.created_at.toISOString(),
        isExpired: row.expires_at ? new Date(row.expires_at) < new Date() : false,
      }));

      logger.debug('获取用户分享链接', { userId: payload.id, count: links.length });
      res.json(links);
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('获取分享链接失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // 创建分享链接
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.post('/api/user/share-links', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    try {
      const { title, url, description, expiresDays } = req.body || {};

      if (!title || !url) {
        return res.status(400).json({ error: '标题和链接必填' });
      }

      // 验证URL格式
      try {
        new URL(url);
      } catch (e) {
        return res.status(400).json({ error: '链接格式不正确' });
      }

      // 生成唯一分享码
      let shareCode;
      let attempts = 0;
      do {
        shareCode = generateShareCode();
        const [existing] = await pool.query('SELECT id FROM user_share_links WHERE share_code = ?', [shareCode]);
        // @ts-expect-error TS(2339): Property 'length' does not exist on type 'QueryRes... Remove this comment to see the full error message
        if (existing.length === 0) break;
        attempts++;
        if (attempts > 10) {
          return res.status(500).json({ error: '生成分享码失败，请重试' });
        }
      } while (true);

      // 计算过期时间
      let expiresAt = null;
      if (expiresDays && expiresDays > 0) {
        const expiresDate = new Date();
        expiresDate.setDate(expiresDate.getDate() + parseInt(expiresDays));
        expiresAt = expiresDate;
      }

      const [result] = await pool.query(
        `INSERT INTO user_share_links (user_id, share_code, title, url, description, expires_at) 
         VALUES (?, ?, ?, ?, ?, ?)`,
        [payload.id, shareCode, String(title), String(url), description || null, expiresAt],
      );

      // @ts-expect-error TS(2339): Property 'insertId' does not exist on type 'QueryR... Remove this comment to see the full error message
      logger.info('创建分享链接', { userId: payload.id, shareCode, linkId: result.insertId });
      res.status(201).json({
        // @ts-expect-error TS(2339): Property 'insertId' does not exist on type 'QueryR... Remove this comment to see the full error message
        id: result.insertId,
        shareCode,
        shareUrl: `${req.protocol}://${req.get('host')}/share/${shareCode}`,
      });
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('创建分享链接失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // 删除分享链接
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.delete('/api/user/share-links/:id', requireAuth, async (req, res) => {
    const payload = getUserFromRequest(req);
    if (!payload) return res.status(401).json({ error: '未登录' });
    try {
      const linkId = Number(req.params.id);
      if (!linkId) return res.status(400).json({ error: '缺少链接ID' });

      const [result] = await pool.query(
        'DELETE FROM user_share_links WHERE id = ? AND user_id = ?',
        [linkId, payload.id],
      );

      // @ts-expect-error TS(2339): Property 'affectedRows' does not exist on type 'Qu... Remove this comment to see the full error message
      if (result.affectedRows === 0) {
        logger.warn('尝试删除其他用户的分享链接', { userId: payload.id, linkId });
        return res.status(404).json({ error: '链接不存在或无权限' });
      }

      logger.debug('删除分享链接', { userId: payload.id, linkId });
      res.json({ ok: true });
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('删除分享链接失败', { error: e.message, userId: payload.id });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // 访问分享链接（公开接口，无需登录）
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.get('/api/share/:code', async (req, res) => {
    try {
      const { code } = req.params;
      if (!code) return res.status(400).json({ error: '分享码必填' });

      const [rows] = await pool.query(
        'SELECT id, title, url, description, access_count, expires_at FROM user_share_links WHERE share_code = ?',
        [code],
      );

      // @ts-expect-error TS(2339): Property 'length' does not exist on type 'QueryRes... Remove this comment to see the full error message
      if (rows.length === 0) {
        return res.status(404).json({ error: '分享链接不存在' });
      }

      // @ts-expect-error TS(7053): Element implicitly has an 'any' type because expre... Remove this comment to see the full error message
      const link = rows[0];

      // 检查是否过期
      if (link.expires_at && new Date(link.expires_at) < new Date()) {
        return res.status(410).json({ error: '分享链接已过期' });
      }

      // 增加访问次数
      await pool.query(
        'UPDATE user_share_links SET access_count = access_count + 1 WHERE id = ?',
        [link.id],
      );

      res.json({
        title: link.title,
        url: link.url,
        description: link.description || '',
        accessCount: (link.access_count || 0) + 1,
      });
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('访问分享链接失败', { error: e.message, code: req.params.code });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });
}

