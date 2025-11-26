 import express from 'express';
 import path from 'path';
 import { fileURLToPath } from 'url';
 import { Config } from './config/env.ts';
 import logger from '../middlewares/logger.ts';
 import { registerGlobalMiddlewares, registerErrorHandlers, registerStaticResourceMiddlewares } from './modules/InitConfigAPIs/globalMiddlewares.ts';
 import { initDatabase } from './modules/InitConfigAPIs/dbinit.ts';
 import { redirect } from './modules/InitConfigAPIs/redirect.ts';
 import { registerPageRoutes } from '../router/pages.ts';
 // user 模块
 import { handleShareLinkVisit, registerShareLinkApiRoutes } from './modules/user/sharelink.ts';
 import { registerRegisterRoutes } from './modules/user/register.ts';
 import { registerLoginRoutes } from './modules/user/userlogin.ts';
 import { registerBindRoutes } from './modules/user/bindQQ_Email.ts';
 import { registerResetPwdRoutes } from './modules/user/resetPwd.ts';
 import { registerUserDataRoutes } from './modules/user/UserDataManage.ts';
 // auth 模块
 import { registerAuthCodeRoutes } from './modules/auth/authCode.ts';
 import { registerAdminIpListRoutes } from './modules/auth/auth-ip-list.ts';
 import { checkSMTPConfig } from './modules/auth/SMTP.ts';
 // game 模块
 import { registerGameWrongQuestionRoutes } from './modules/game/GameWrongQue.ts';
 import { registerFriendRoutes, registerFriendInvitationCleanupTask } from './modules/game/GameFriendsManage.ts';
 import { registerGameCheckinsRoutes } from './modules/game/GameCheckinsManager.ts';
 import { registerGameDataRoutes } from './modules/game/GameDataManage.ts';
 // ai 模块
 import { registerAiTalksRoutes } from './modules/ai/AITalksAPI.ts';
 import { registerAiTalkHistoryRoutes } from './modules/ai/AITalk-HistoryAPI.ts';

 // =============================================================================
 // 基础配置（从 server.ts 抽取）
 // =============================================================================
 const __filename = fileURLToPath(import.meta.url);

 // 与原 server.ts 中 __dirname 语义一致：指向 src 目录
 export const SERVER_ROOT_DIR = path.dirname(__filename);

 // 创建全局 app 实例
 export const app = express();

 // =============================================================================
 // 环境变量配置（从 server.ts 抽取）
 // =============================================================================
 export const NODE_ENV: string = Config.NODE_ENV;
 // const FORCE_HTTPS = Config.FORCE_HTTPS === 'true' || NODE_ENV === 'production';

 // CORS允许的域名列表（从环境变量读取，支持多个域名用逗号分隔）
 // 开发环境默认允许localhost，生产环境必须配置
 export const ALLOWED_ORIGINS: string[] = Config.ALLOWED_ORIGINS.length > 0
   ? Config.ALLOWED_ORIGINS
   : (NODE_ENV === 'production' ? [] : ['http://localhost:3000', 'http://127.0.0.1:3000']);

 // 请求体大小限制（默认10MB）
 export const MAX_REQUEST_SIZE: string | number = Config.MAX_REQUEST_SIZE;

 // =============================================================================
 // 全局中间件与基础配置
 // =============================================================================

 // 重定向
 redirect(app);

 // body 限制、压缩、两个 rate limit、CORS、安全缓存头 API
 registerGlobalMiddlewares(app, { NODE_ENV, MAX_REQUEST_SIZE, ALLOWED_ORIGINS });

 // SMTP协议配置
 checkSMTPConfig();

 // 好友邀请清理任务（封装在 GameFriendsManage.ts 中）
 registerFriendInvitationCleanupTask();

 // 数据库初始化api：启动时初始化数据库并确保管理员用户存在
 initDatabase();

 // =============================================================================
 // Web 页面路由模块（返回前端 HTML 页面）
 // =============================================================================
 registerPageRoutes(app);

 // 分享链接访问页面（公开，无需登录）
 app.get('/share/:code', handleShareLinkVisit);

 // =============================================================================
 // API 路由模块
 // =============================================================================

 // 认证API - 验证码 (图形 + 滑块)
 registerAuthCodeRoutes(app);
 registerRegisterRoutes(app);

 // 登录/登出API
 registerLoginRoutes(app);

 // 绑定API
 registerBindRoutes(app);

 // 重置密码API
 registerResetPwdRoutes(app);

 // IP-黑白名单管理（仅管理员）API
 registerAdminIpListRoutes(app);

 // 分享链接API
 registerShareLinkApiRoutes(app);

 // 用户数据API
 registerUserDataRoutes(app);

 // 游戏数据API - 错题集API
 registerGameWrongQuestionRoutes(app);

 // 游戏数据API - 好友相关API
 registerFriendRoutes(app);

 // 游戏数据API - 签到相关API
 registerGameCheckinsRoutes(app);

 // 游戏数据API - 基础游戏数据API
 registerGameDataRoutes(app);

 // AI聊天API
 registerAiTalksRoutes(app);

 // AI聊天历史会话API
 registerAiTalkHistoryRoutes(app);

 // =============================================================================
 // 静态资源与错误处理
 // =============================================================================

 // 注意：SERVER_ROOT_DIR 当前指向 contract-chat-backend/src 目录
 // 因此前端根目录需要从此处回退两级到 ChallengeCup，再进入 contract-chat-frontend
 const staticMiddleware = express.static(path.join(SERVER_ROOT_DIR, '../../contract-chat-frontend'), {
   index: false,
   dotfiles: 'ignore',
   fallthrough: true,
   maxAge: NODE_ENV === 'production' ? '1y' : '0', // 生产环境缓存1年，开发环境不缓存
   etag: true,
   lastModified: true
 });

 registerStaticResourceMiddlewares(app, { NODE_ENV, staticMiddleware });

 // 统一错误处理中间件API
 registerErrorHandlers(app, NODE_ENV);
