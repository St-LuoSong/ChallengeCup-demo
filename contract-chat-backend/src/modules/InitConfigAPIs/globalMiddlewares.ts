import type { Application, RequestHandler } from 'express';
import express from 'express';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import logger from '../../../middlewares/logger.ts';
import { getUserFromRequest } from '../../../middlewares/auth.ts';

interface GlobalMiddlewareOptions {
  NODE_ENV: string;
  MAX_REQUEST_SIZE: string | number;
  ALLOWED_ORIGINS: string[];
}

// 好友邀请频率限制：1分钟内最多5次
export const friendInviteLimiter = rateLimit({
  windowMs: 60 * 1000, // 1分钟
  max: 5, // 最多5次
  message: { error: '发送请求过于频繁，请等待1分钟后再试' },
  standardHeaders: true,
  legacyHeaders: false,
});

export function registerGlobalMiddlewares(app: Application, options: GlobalMiddlewareOptions) {
  const { NODE_ENV, MAX_REQUEST_SIZE, ALLOWED_ORIGINS } = options;

  // 请求体大小限制
  app.use(express.json({ limit: MAX_REQUEST_SIZE }));
  app.use(express.urlencoded({ extended: true, limit: MAX_REQUEST_SIZE }));
  app.use(cookieParser());

  // 响应压缩（生产环境启用Gzip压缩）
  if (NODE_ENV === 'production') {
    app.use(compression({
      level: 6,
      filter: (req, res) => {
        // 只压缩文本类型的响应
        if (req.headers['x-no-compression']) {
          return false;
        }
        return compression.filter(req, res);
      },
    }));
    logger.info('响应压缩已启用');
  } else {
    // 开发环境也启用压缩以便测试
    app.use(compression({ level: 1 }));
  }

  // 请求限流（聊天接口）
  const chatLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
  });
  app.use('/api/chat', chatLimiter);

  // 安全的跨域配置
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.use((req, res, next) => {
    const origin = req.headers.origin;

    // 检查请求来源是否在允许列表中
    if (origin && ALLOWED_ORIGINS.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    } else if (NODE_ENV === 'development' && !origin) {
      // 开发环境允许无origin的请求（如Postman、curl等）
      res.setHeader('Access-Control-Allow-Origin', '*');
    } else if (NODE_ENV === 'production') {
      // 生产环境：如果origin不在允许列表中，记录警告但不设置CORS头
      logger.warn('CORS请求被拒绝', {
        origin,
        allowedOrigins: ALLOWED_ORIGINS,
        path: req.path,
      });
      return res.status(403).json({ error: 'CORS policy: Origin not allowed' });
    }

    // 处理预检请求
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
      res.setHeader('Access-Control-Max-Age', '86400'); // 24小时
      return res.status(204).end();
    }

    next();
  });

  // API响应缓存头中间件
  app.use((req, res, next) => {
    // 只对API路由设置缓存头
    if (req.path.startsWith('/api/')) {
      // 根据API类型设置不同的缓存策略
      if (req.path.startsWith('/api/auth/') || req.path.startsWith('/api/user/')) {
        // 认证和用户相关API：不缓存（包含敏感信息）
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      } else if (req.path.startsWith('/api/chat')) {
        // 聊天API：不缓存（实时数据）
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      } else if (req.path.startsWith('/api/captcha')) {
        // 验证码API：不缓存
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      } else if (req.method === 'GET' && !req.path.includes('/api/auth/')) {
        // 其他GET请求：短期缓存（5分钟）
        res.setHeader('Cache-Control', 'private, max-age=300, must-revalidate');
      } else {
        // 其他API：不缓存
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      }
    }
    next();
  });
}

// 注册静态资源缓存与 staticMiddleware 包装逻辑
export function registerStaticResourceMiddlewares(app: Application, options: { NODE_ENV: string; staticMiddleware: RequestHandler }) {
  const { NODE_ENV, staticMiddleware } = options;

  // 静态资源缓存头中间件（优化版）
  app.use((req, res, next) => {
    // 静态资源文件（JS、CSS、图片、字体等）
    if (/\.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot|webp)$/i.test(req.path)) {
      if (NODE_ENV === 'production') {
        // 生产环境：长期缓存（1年），使用immutable标记
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.setHeader('Vary', 'Accept-Encoding');
      } else {
        // 开发环境：短期缓存（5分钟），便于开发调试
        res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
      }
    }
    // HTML文件：不缓存或短期缓存
    else if (/\.html?$/i.test(req.path)) {
      if (NODE_ENV === 'production') {
        // 生产环境：短期缓存（5分钟），确保更新及时生效
        res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
      } else {
        // 开发环境：不缓存
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      }
    }
    // JSON数据文件：短期缓存
    else if (/\.json$/i.test(req.path)) {
      res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
    }
    next();
  });

  // staticMiddleware 包装，保留原有 GAME_Demo1_Page 特殊逻辑
  app.use((req, res, next) => {
    if (req.path.includes('GAME_Demo1_Page/game.html')) {
      return next();
    }
    staticMiddleware(req, res, (err: any) => {
      if (err && err.code === 'ENOENT') {
        return next();
      }
      next(err);
    });
  });
}

// 统一注册 404 与全局错误处理中间件
export function registerErrorHandlers(app: Application, NODE_ENV: string) {
  // 404处理
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({
        error: '接口不存在',
        code: 'NOT_FOUND',
        path: req.path
      });
    }
    // 非API请求，返回404页面或继续
    res.status(404).send('页面未找到');
  });

  // 全局错误处理中间件（必须放在所有路由之后）
  // @ts-expect-error TS(6133): 'next' is declared but its value is never read.
  app.use((err: any, req: any, res: any, next: any) => {
    // 记录错误日志
    logger.error('服务器错误', {
      error: err.message,
      stack: err.stack,
      path: req.path,
      method: req.method,
      ip: req.ip,
      userId: req.user?.id || getUserFromRequest(req)?.id
    });

    // 根据错误类型返回不同的错误响应
    if (err.name === 'ValidationError') {
      return res.status(400).json({
        error: '请求参数错误',
        code: 'VALIDATION_ERROR',
        details: err.message
      });
    }

    if (err.name === 'UnauthorizedError' || err.status === 401) {
      return res.status(401).json({
        error: '未授权访问',
        code: 'UNAUTHORIZED'
      });
    }

    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: '数据已存在',
        code: 'DUPLICATE_ENTRY'
      });
    }

    if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(400).json({
        error: '数据关联错误',
        code: 'FOREIGN_KEY_ERROR'
      });
    }

    // 默认错误响应
    const statusCode = err.status || err.statusCode || 500;
    const errorMessage = NODE_ENV === 'production'
      ? '服务器内部错误'
      : err.message || '服务器内部错误';

    res.status(statusCode).json({
      error: errorMessage,
      code: err.code || 'INTERNAL_ERROR',
      ...(NODE_ENV === 'development' && { stack: err.stack })
    });
  });
}

