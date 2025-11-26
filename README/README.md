# 合同聊天系统 / 法律咨询AI助手

> 🎓 挑战杯参赛项目 | AI驱动的智能法律咨询平台

---

## 📖 项目简介

这是一个基于AI的法律咨询系统，提供智能对话、案例分析、法律知识科普游戏等功能，帮助用户更好地理解和运用法律知识。

### 核心功能

- 🤖 **AI法律咨询** - 智能问答，提供专业法律建议
- 📚 **历史记录** - 保存和管理对话历史
- ⭐ **收藏功能** - 收藏重要对话内容
- 🎮 **法律游戏** - 寓教于乐的法律知识游戏
- 🔍 **智能提示** - 自定义AI提示词增强
- 📖 **法律资源** - 快速访问法律数据库

---

## 🏗️ 技术架构

### 前端
- **框架**：HTML5 + CSS3 + JavaScript
- **UI库**：Bootstrap 5.3.2
- **服务器**：Express.js (5000端口)
- **特性**：多页应用，Markdown渲染，代码高亮

### 后端
- **框架**：Node.js + Express + TypeScript
- **端口**：3000
- **数据库**：MySQL 8.0
- **AI服务**：豆包API

### 基础设施
- **Web服务器**：Nginx
- **进程管理**：PM2
- **SSL证书**：Let's Encrypt

---

## 📁 项目结构

```
Project/
├── contract-chat-backend/        # 后端项目 (3000端口)
│   ├── src/                      # TypeScript源码
│   ├── dist/                     # 编译后的JS
│   ├── .env                      # 环境变量
│   └── package.json
│
├── contract-chat-frontend/       # 前端项目 (5000端口) ⭐新增
│   ├── src/                      # 源代码
│   │   ├── pages/                # 页面
│   │   └── assets/               # 静态资源
│   ├── server.js                 # Express服务器 ⭐新增
│   └── package.json
│
├── 📚 文档/
│   ├── README.md                       # 本文件
│   ├── 部署指南.md                      # 详细部署教程
│   ├── 部署检查清单.md                  # 部署进度跟踪
│   ├── 前端API配置说明.md               # API配置指南
│   ├── 前端优化部署指南.md ⭐新增        # 5000端口部署
│   ├── 前端优化总结.md ⭐新增            # 优化内容汇总
│   ├── 启动指南.md ⭐新增                # 快速启动
│   ├── 项目架构说明.md ⭐新增            # 架构文档
│   ├── 常用命令速查.md                  # 运维命令
│   ├── 问题排查指南.md                  # 问题诊断
│   └── README_部署说明.md              # 文档导航
│
└── .gitignore
```

---

## 🚀 快速开始

### 前置要求

- Node.js 18+ 
- MySQL 8.0+
- Git

### 本地开发

#### 1. 克隆项目

```bash
git clone https://github.com/你的用户名/contract-chat.git
cd contract-chat
```

#### 2. 启动后端

```bash
cd contract-chat-backend

# 安装依赖
npm install

# 配置环境变量
cp .env.example .env
# 编辑 .env 文件，配置数据库等信息

# 编译TypeScript
npm run build

# 启动服务
npm run start:ts
```

**访问**：http://localhost:3000

---

#### 3. 启动前端 ⭐新功能

```bash
cd contract-chat-frontend

# 安装依赖
npm install

# 启动服务器
npm start

# 开发模式（自动重启）
npm run dev
```

**访问**：http://localhost:5000

---

### 使用PM2（推荐生产环境）

```bash
# 安装PM2
npm install -g pm2

# 启动后端
cd contract-chat-backend
pm2 start dist/server.js --name contract-chat-backend

# 启动前端
cd ../contract-chat-frontend
pm2 start server.js --name contract-chat-frontend

# 查看状态
pm2 status

# 查看日志
pm2 logs
```

---

## 📊 端口说明

| 服务 | 端口 | 说明 | 访问地址 |
|-----|------|------|---------|
| 前端 | 5000 | Express静态服务器 ⭐ | http://localhost:5000 |
| 后端 | 3000 | RESTful API | http://localhost:3000 |
| MySQL | 3306 | 数据库 | localhost:3306 |
| Nginx | 80/443 | 反向代理（生产） | http://yourdomain.com |

---

## 🔧 配置说明

### 后端环境变量 (`.env`)

```env
# API密钥
DOUBAO_API_KEY=你的豆包API密钥

# 服务端口
PORT=3000

# 数据库配置
DB_HOST=localhost
DB_USER=contract_user
DB_PASSWORD=你的数据库密码
DB_NAME=contract_chat

# JWT密钥（生产环境必须修改！）
JWT_SECRET=your_strong_secret_key

# 邮箱配置（可选）
SMTP_QQ_HOST=smtp.qq.com
SMTP_QQ_PORT=587
SMTP_QQ_USER=your_email@qq.com
SMTP_QQ_PASS=your_auth_code
```

### 前端环境变量 (`.env`) ⭐新增

```env
# 前端端口
PORT=5000
```

---

## 📚 文档导航

### 新手入门

1. **[README.md](./README.md)** - 项目概览（本文件）
2. **[启动指南.md](./启动指南.md)** ⭐ - 本地快速启动
3. **[项目架构说明.md](./项目架构说明.md)** ⭐ - 了解架构

### 部署上线

1. **[README_部署说明.md](./README_部署说明.md)** - 部署文档总览
2. **[部署指南.md](./部署指南.md)** - 详细部署步骤
3. **[前端优化部署指南.md](./前端优化部署指南.md)** ⭐ - 5000端口部署
4. **[部署检查清单.md](./部署检查清单.md)** - 进度跟踪

### 配置和优化

1. **[前端API配置说明.md](./前端API配置说明.md)** - API地址配置
2. **[前端优化总结.md](./前端优化总结.md)** ⭐ - 优化内容汇总
3. **[常用命令速查.md](./常用命令速查.md)** - 运维命令

### 问题解决

1. **[问题排查指南.md](./问题排查指南.md)** - 常见问题诊断

---

## 🎯 核心特性

### ⭐ 最新优化（前端5000端口）

- ✅ **前端服务器化** - 不再依赖纯静态文件
- ✅ **统一路由管理** - 自动处理所有页面路由
- ✅ **独立部署** - 前后端完全分离
- ✅ **热重载开发** - 开发模式自动重启
- ✅ **PM2支持** - 生产环境进程管理

### AI对话功能

- 🤖 智能法律咨询
- 💡 提示词增强系统
- 📝 Markdown格式渲染
- 🎨 代码高亮显示

### 用户系统

- 👤 用户注册/登录
- 🔐 JWT身份认证
- 📧 邮箱验证（可选）
- 👨‍💼 用户中心管理

### 数据管理

- 💾 对话历史保存
- ⭐ 收藏功能
- 🔍 历史检索
- 📊 数据统计

---

## 🌐 部署方案

### 方案一：Nginx直接服务（最简单）

适合小型项目，性能最优。

```nginx
server {
    listen 80;
    root /var/www/contract-chat/contract-chat-frontend/src;
    
    location / {
        try_files $uri $uri/ =404;
    }
    
    location /api/ {
        proxy_pass http://localhost:3000/;
    }
}
```

---

### 方案二：前后端分离（推荐）⭐

适合中大型项目，易于管理和扩展。

```nginx
server {
    listen 80;
    
    # 前端服务器
    location / {
        proxy_pass http://localhost:5000;
    }
    
    # 后端API
    location /api/ {
        proxy_pass http://localhost:3000/;
    }
}
```

```bash
# PM2启动
pm2 start contract-chat-frontend/server.js --name frontend
pm2 start contract-chat-backend/dist/server.js --name backend
```

**详细配置**：参见[前端优化部署指南.md](./前端优化部署指南.md)

---

## 🔒 安全提醒

### ⚠️ 必须修改的配置

部署前请务必修改：

1. **JWT密钥** - `contract-chat-backend/.env` 中的 `JWT_SECRET`
2. **数据库密码** - `DB_PASSWORD`
3. **管理员密码** - `ADMIN_PASSWORD`
4. **.env权限** - 设置为600 (`chmod 600 .env`)

### 安全最佳实践

- ✅ 使用HTTPS（Let's Encrypt免费证书）
- ✅ 启用防火墙（UFW/Firewalld）
- ✅ 定期更新依赖
- ✅ 实施备份策略
- ✅ 配置日志监控

---

## 📈 性能优化

### Nginx优化

```nginx
# Gzip压缩
gzip on;
gzip_types text/plain text/css application/json application/javascript;

# 静态文件缓存
location ~* \.(jpg|jpeg|png|gif|ico|css|js)$ {
    expires 30d;
    add_header Cache-Control "public, immutable";
}
```

### PM2集群模式

```bash
# 使用所有CPU核心
pm2 start server.js -i max --name myapp
```

---

## 🐛 常见问题

### 端口被占用

```bash
# Windows
netstat -ano | findstr :5000
taskkill /PID 进程号 /F

# Linux
lsof -i :5000
kill -9 进程号
```

### 数据库连接失败

1. 检查MySQL是否运行
2. 验证.env配置
3. 测试连接：`mysql -u contract_user -p contract_chat`

### 前端API调用失败

1. 检查后端是否运行（`pm2 status`）
2. 查看Nginx配置（`sudo nginx -t`）
3. 检查浏览器控制台Network标签

**更多问题**：参见[问题排查指南.md](./问题排查指南.md)

---

## 💰 部署费用估算

### 腾讯云配置推荐

**入门版**（适合开发测试）
- 2核4G，3Mbps带宽
- 约 ¥100-120/月

**标准版**（适合正式运营）
- 4核8G，5Mbps带宽
- 约 ¥200-300/月

### 其他费用

- 域名：¥55/年（.com）
- SSL证书：免费（Let's Encrypt）
- **年度总计**：约 ¥1200-3600

**省钱技巧**：学生认证、购买包年、使用代金券

---

## 📅 开发路线图

### v1.0 ✅ 已完成
- [x] 基础AI对话功能
- [x] 用户系统
- [x] 历史记录和收藏
- [x] 法律知识游戏
- [x] 前端服务器优化 ⭐

### v1.1 🔄 进行中
- [ ] 用户反馈系统
- [ ] 数据分析面板
- [ ] 移动端优化

### v2.0 📋 计划中
- [ ] 微信小程序
- [ ] 多模型支持
- [ ] 实时协作
- [ ] API开放平台

---

## 🤝 贡献指南

欢迎贡献代码！请遵循以下步骤：

1. Fork项目
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启Pull Request

---

## 📝 更新日志

### v1.1.0 (2024-11) ⭐最新
- ✨ 新增前端Express服务器（5000端口）
- ✨ 统一路由管理系统
- 📚 完善部署文档体系
- 🛠️ 优化开发工作流
- 📖 新增项目架构文档

### v1.0.0 (2024)
- 🎉 项目初始版本
- ✅ AI对话功能
- ✅ 用户系统
- ✅ 法律游戏

---

## 📄 许可证

本项目仅供学习和参考使用。

---

## 👥 团队

- 项目负责人：[你的名字]
- 指导老师：[老师名字]
- 团队成员：[团队成员]

---

## 📞 联系我们

- **Email**: your-email@example.com
- **项目地址**: https://github.com/你的用户名/contract-chat
- **在线演示**: https://yourdomain.com（部署后）

---

## 🙏 致谢

感谢以下开源项目和服务：

- [Node.js](https://nodejs.org/)
- [Express.js](https://expressjs.com/)
- [MySQL](https://www.mysql.com/)
- [Bootstrap](https://getbootstrap.com/)
- [PM2](https://pm2.keymetrics.io/)
- [Nginx](https://nginx.org/)
- 豆包AI

---

## ⭐ Star History

如果这个项目对你有帮助，请给一个⭐Star支持一下！

---

**最后更新：2024年11月**

**版本：v1.1.0**

**祝你使用愉快！🎉**
