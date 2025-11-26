import express from 'express';
import logger from '../../../middlewares/logger.js';
// @ts-expect-error TS(6192): All imports in import declaration are unused.
import { query, queryOne, insert, update, remove } from '../../../config/db-utils.js';

export function redirect(app: express.Application) {
    const FORCE_HTTPS =
        process.env.FORCE_HTTPS === 'true' ||
        process.env.NODE_ENV === 'production';

    // HTTPS 强制重定向
    if (FORCE_HTTPS) {
        app.use((req, res, next) => {
            const isSecure =
                req.secure ||
                req.headers['x-forwarded-proto'] === 'https' ||
                req.headers['x-forwarded-ssl'] === 'on';

            if (!isSecure && req.method === 'GET') {
                return res.redirect(
                    301,
                    `https://${req.headers.host}${req.url}`
                );
            }
            next();
        });
    }

    // 旧路径重定向
    app.use((req, res, next) => {
        if (
            req.path.includes('GAME_Demo1_Page/game.html') ||
            req.path === '/Page/GAME_Demo1_Page/game.html' ||
            (req.path.endsWith('game.html') &&
                req.path.includes('GAME_Demo1_Page'))
        ) {
            logger.debug('检测到旧路径请求，重定向', { path: req.path });
            return res.redirect(301, '/game1');
        }
        next();
    });
}
