/**
 * 前端静态文件服务器
 * 端口：5000
 */

const express = require('express');
const path = require('path');
const app = express();

const PORT = process.env.PORT || 5000;

// 设置静态文件目录
app.use(express.static(path.join(__dirname, 'src')));

// 路由配置
const routes = {
  '/': '/pages/MainPage/index.html',
  '/main': '/pages/MainPage/index.html',
  '/login': '/pages/LoginPage/login.html',
  '/game1': '/pages/GAME_LEVEL_Page/gamelevel.html',
  '/game-menu': '/pages/GAME_Demo1_Page/GameMainMenu.html',
  '/game-qa': '/pages/GAME_ASKANS_Page/KnowledgeAskAndAnsGame.html',
  '/favorite': '/pages/FavoritePage/favorite.html',
  '/more': '/pages/MorePage/more.html',
  '/help': '/pages/HelpPage/help.html',
  '/user': '/pages/UserCenterPage/user.html'
};

// 设置路由
Object.keys(routes).forEach(route => {
  app.get(route, (req, res) => {
    res.sendFile(path.join(__dirname, 'src', routes[route]));
  });
});

// API代理（可选，如果需要在开发环境代理后端API）
// 如果使用此功能，需要安装 http-proxy-middleware
// npm install http-proxy-middleware
/*
const { createProxyMiddleware } = require('http-proxy-middleware');
app.use('/api', createProxyMiddleware({
  target: 'http://localhost:3000',
  changeOrigin: true,
  pathRewrite: {
    '^/api': '' // 移除/api前缀
  }
}));
*/

// 404处理
app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'src', 'pages/MainPage/index.html'));
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════════╗
║   前端服务器已启动                                    ║
║   端口：${PORT}                                       ║
║   访问：http://localhost:${PORT}                      ║
║                                                      ║
║   可用路由：                                          ║
║   - http://localhost:${PORT}/          (主页)        ║
║   - http://localhost:${PORT}/login     (登录)        ║
║   - http://localhost:${PORT}/game1     (游戏)        ║
║   - http://localhost:${PORT}/favorite  (收藏)        ║
║   - http://localhost:${PORT}/more      (更多)        ║
║   - http://localhost:${PORT}/help      (帮助)        ║
║   - http://localhost:${PORT}/user      (用户中心)     ║
╚══════════════════════════════════════════════════════╝
  `);
});

// 优雅关闭
process.on('SIGTERM', () => {
  console.log('收到 SIGTERM 信号，正在关闭服务器...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('\n收到 SIGINT 信号，正在关闭服务器...');
  process.exit(0);
});
