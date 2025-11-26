# 合同聊天系统 - 前端

法律咨询AI助手的前端应用。

## 技术栈

- HTML5 + CSS3 + JavaScript
- Express.js (静态文件服务器)
- Bootstrap 5

## 项目结构

```
contract-chat-frontend/
├── src/                    # 源代码目录
│   ├── assets/            # 静态资源
│   ├── pages/             # 页面
│   │   ├── MainPage/      # 主页（AI对话）
│   │   ├── LoginPage/     # 登录页
│   │   ├── FavoritePage/  # 收藏页
│   │   ├── MorePage/      # 更多页面
│   │   ├── HelpPage/      # 帮助页面
│   │   ├── UserCenterPage/ # 用户中心
│   │   └── GAME_*_Page/   # 游戏页面
│   └── index.html         # 入口页面
├── server.js              # Express服务器
├── package.json
└── README.md

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 启动开发服务器

```bash
npm start
```

服务器将在 `http://localhost:5000` 启动。

### 3. 开发模式（自动重启）

```bash
npm run dev
```

使用nodemon自动监听文件变化并重启服务器。

## 可用路由

| 路由 | 页面 | 说明 |
|-----|------|------|
| `/` | 主页 | AI对话界面 |
| `/login` | 登录页 | 用户登录/注册 |
| `/game1` | 游戏关卡 | 法律知识游戏 |
| `/game-menu` | 游戏菜单 | 游戏选择菜单 |
| `/game-qa` | 问答游戏 | 法律知识问答 |
| `/favorite` | 收藏 | 收藏的对话 |
| `/more` | 更多 | 更多功能 |
| `/help` | 帮助 | 使用帮助 |
| `/user` | 用户中心 | 个人信息管理 |

## 配置

### 端口配置

在项目根目录创建 `.env` 文件：

```env
PORT=5000
```

或者在启动时指定：

```bash
PORT=8080 npm start
```

### API配置

前端默认通过相对路径 `/api/` 调用后端API。

开发环境下，如果需要代理到后端，可以在 `server.js` 中取消注释API代理部分：

```javascript
// 先安装依赖
npm install http-proxy-middleware

// 然后在server.js中启用代理配置
```

## 部署

### 开发环境部署

```bash
# 1. 安装依赖
npm install

# 2. 启动服务器
npm start
```

### 生产环境部署

#### 方案一：使用PM2（推荐）

```bash
# 安装PM2
npm install -g pm2

# 启动前端服务器
pm2 start server.js --name contract-chat-frontend

# 设置开机自启
pm2 save
pm2 startup
```

#### 方案二：使用Nginx（推荐用于生产）

不启动Node.js服务器，直接使用Nginx服务静态文件：

```nginx
server {
    listen 80;
    server_name yourdomain.com;
    
    root /var/www/contract-chat/contract-chat-frontend/src;
    index index.html;
    
    location / {
        try_files $uri $uri/ /index.html;
    }
    
    # 路由重写
    location /login {
        alias /var/www/contract-chat/contract-chat-frontend/src/pages/LoginPage/login.html;
    }
    
    # 其他路由...
}
```

#### 方案三：前后端同时使用PM2

```bash
# 启动后端（3000端口）
cd contract-chat-backend
pm2 start dist/server.js --name contract-chat-backend

# 启动前端（5000端口）
cd ../contract-chat-frontend
pm2 start server.js --name contract-chat-frontend

# 使用Nginx反向代理
```

Nginx配置：

```nginx
server {
    listen 80;
    server_name yourdomain.com;
    
    # 前端
    location / {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
    }
    
    # 后端API
    location /api/ {
        proxy_pass http://localhost:3000/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
    }
}
```

## API接口配置

前端调用API时使用相对路径，例如：

```javascript
// 推荐：相对路径（自动适配）
fetch('/api/chat/send', {
  method: 'POST',
  // ...
});

// 或者：绝对路径
const API_URL = 'https://yourdomain.com/api';
fetch(`${API_URL}/chat/send`, {
  method: 'POST',
  // ...
});
```

## 测试

```bash
# 运行测试
npm test

# 监听模式
npm run test:watch

# 生成覆盖率报告
npm run test:coverage
```

## 常见问题

### 1. 端口被占用

```bash
# 查找占用5000端口的进程
# Windows
netstat -ano | findstr :5000

# Linux/Mac
lsof -i :5000

# 杀死进程
# Windows
taskkill /PID 进程号 /F

# Linux/Mac
kill -9 进程号
```

### 2. 静态资源404

确保路径正确，所有资源路径都是相对于 `src/` 目录的。

### 3. API调用失败

- 检查后端是否运行（3000端口）
- 检查Nginx配置
- 查看浏览器控制台Network标签

## 开发建议

### 1. 文件组织

- 每个页面独立一个目录
- CSS、JS、HTML放在同一目录
- 共用资源放在 `common/` 或 `assets/`

### 2. 路径规范

- 使用绝对路径：`/src/pages/...`
- 避免硬编码域名
- API使用相对路径：`/api/...`

### 3. 性能优化

- 启用Gzip压缩
- 合并和压缩CSS/JS
- 使用CDN加速静态资源
- 图片优化和懒加载

## 许可证

本项目仅供学习和参考使用。

## 联系方式

如有问题，请查看部署文档或联系开发团队。
