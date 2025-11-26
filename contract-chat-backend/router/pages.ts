import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import type { Application } from 'express';
import logger from '../middlewares/logger.ts';
import { requireAuth } from '../middlewares/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 页面路由注册函数
export function registerPageRoutes(app: Application) {
  // 题库 JSON
  app.get('/api/question-bank.json', (req, res) => {
    res.sendFile(path.join(__dirname, '../src/data/question-bank.json'));
  });

  // 登录页面
  app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, '../../contract-chat-frontend/src/pages/LoginPage/login.html'));
  });

  // 首页路由 - 支持游客访问
  app.get('/', (req, res) => {
    // 游客模式由前端控制，后端不做限制
    res.sendFile(path.join(__dirname, '../../contract-chat-frontend/src/pages/MainPage/index.html'));
  });

  // 游戏页面 - 支持游客访问
  app.get('/game1', (req, res) => {
    const filePath = path.join(__dirname, '../../contract-chat-frontend/src/pages/GAME_Demo1_Page/GameMainMenu.html');
    if (!fs.existsSync(filePath)) {
      logger.error('游戏页面文件不存在', { path: filePath });
      return res.status(404).send('游戏页面文件未找到');
    }
    res.sendFile(filePath, (err) => {
      if (err) {
        logger.error('发送文件失败', { error: (err as any).message, path: filePath });
        res.status(404).send('文件未找到');
      }
    });
  });

  app.get('/Page/GAME_Demo1_Page/game.html', (req, res) => {
    res.redirect(301, '/game1');
  });

  // 收藏页面 - 支持游客访问
  app.get('/favorite', (req, res) => {
    res.sendFile(path.join(__dirname, '../../contract-chat-frontend/src/pages/FavoritePage/favorite.html'));
  });

  // 帮助页面 - 支持游客访问
  app.get('/help', (req, res) => {
    res.sendFile(path.join(__dirname, '../../contract-chat-frontend/src/pages/HelpPage/help.html'));
  });

  // 更多页面 - 支持游客访问
  app.get('/more', (req, res) => {
    res.sendFile(path.join(__dirname, '../../contract-chat-frontend/src/pages/MorePage/more.html'));
  });

  // 用户中心页面 - 需要登录
  app.get('/user', requireAuth, (req, res) => {
    res.sendFile(path.join(__dirname, '../../contract-chat-frontend/src/pages/UserCenterPage/user.html'));
  });
}
