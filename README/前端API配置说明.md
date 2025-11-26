# 前端API配置说明

## 📌 重要提醒

部署到服务器后，前端需要修改API请求地址，否则无法正常调用后端接口！

---

## 🔍 查找API配置文件

你的前端项目中，API请求地址可能在以下位置：

### 1. 配置文件
- `src/config/api.js` 或 `api.ts`
- `src/config/index.js`
- `src/utils/request.js`
- `src/pages/MainPage/Js/chat-config.js`

### 2. 查找方法

#### 方法一：搜索关键词
在项目中搜索以下关键词：
- `localhost:3000`
- `127.0.0.1:3000`
- `http://localhost`
- `baseURL`
- `API_URL`
- `BASE_URL`

#### 方法二：检查网络请求
1. 在本地运行前端
2. 打开浏览器开发者工具（F12）
3. 切换到 Network 标签
4. 操作功能（如登录）
5. 查看请求的完整URL

---

## ⚙️ 配置方案

### 方案一：使用相对路径（推荐）

#### 优点
- 自动适应域名变化
- 无需频繁修改
- 开发和生产环境统一

#### 配置示例

**如果有配置文件（如 `chat-config.js`）：**
```javascript
// 开发环境
const API_BASE_URL = 'http://localhost:3000';

// 生产环境（修改为相对路径）
const API_BASE_URL = '/api';

// 或者自动检测
const API_BASE_URL = process.env.NODE_ENV === 'production' 
  ? '/api' 
  : 'http://localhost:3000';
```

**如果直接在代码中写死了URL：**
```javascript
// ❌ 错误示例（硬编码）
fetch('http://localhost:3000/chat/send', {
  method: 'POST',
  // ...
});

// ✅ 正确示例（相对路径）
fetch('/api/chat/send', {
  method: 'POST',
  // ...
});
```

#### Nginx配置对应
```nginx
# 将 /api/ 代理到后端
location /api/ {
    proxy_pass http://localhost:3000/;
    # ...
}
```

**说明**：前端请求 `/api/chat/send` 时，Nginx会转发到 `http://localhost:3000/chat/send`

---

### 方案二：使用环境变量

#### 创建环境配置文件

**`.env.development`（开发环境）：**
```env
VITE_API_BASE_URL=http://localhost:3000
```

**`.env.production`（生产环境）：**
```env
VITE_API_BASE_URL=https://yourdomain.com/api
```

#### 在代码中使用
```javascript
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

// 或者对于非Vite项目
const API_BASE_URL = process.env.REACT_APP_API_BASE_URL;
```

---

### 方案三：使用绝对路径

#### 直接配置完整域名
```javascript
// 生产环境
const API_BASE_URL = 'https://yourdomain.com/api';

// 所有请求
fetch(`${API_BASE_URL}/chat/send`, {
  method: 'POST',
  // ...
});
```

#### 优点
- 配置清晰明确
- 适合CDN部署

#### 缺点
- 域名变更需要修改代码
- 开发和生产环境需要切换

---

## 🔧 实际操作步骤

### 步骤1：找到配置文件

在你的项目中查找：
```bash
# 在项目根目录执行
cd contract-chat-frontend

# 搜索localhost（Windows PowerShell）
Get-ChildItem -Recurse -File -Filter "*.js" | Select-String -Pattern "localhost:3000"

# 搜索baseURL
Get-ChildItem -Recurse -File -Filter "*.js" | Select-String -Pattern "baseURL"
```

### 步骤2：检查你的后端路由

查看 `contract-chat-backend` 的路由配置，确认API路径。

**示例**：如果后端路由是：
```javascript
app.post('/chat/send', ...)
app.post('/user/login', ...)
app.get('/history/list', ...)
```

那么前端应该请求：
- 方案一（相对路径）：`/api/chat/send`
- 方案三（绝对路径）：`https://yourdomain.com/api/chat/send`

### 步骤3：修改前端配置

找到所有API请求的地方，统一修改为配置的地址。

### 步骤4：测试验证

1. 在服务器上重新部署前端代码
2. 清除浏览器缓存（Ctrl + Shift + Delete）
3. 打开浏览器开发者工具（F12）
4. 切换到 Network 标签
5. 测试功能（登录、发送消息等）
6. 查看请求URL是否正确
7. 查看响应是否成功

---

## 📝 常见API端点示例

根据你的项目，可能包含以下API：

### 用户相关
- `POST /api/user/register` - 注册
- `POST /api/user/login` - 登录
- `GET /api/user/info` - 获取用户信息
- `PUT /api/user/update` - 更新用户信息
- `POST /api/user/logout` - 登出

### 对话相关
- `POST /api/chat/send` - 发送消息
- `GET /api/chat/history` - 获取历史对话
- `DELETE /api/chat/delete/:id` - 删除对话
- `POST /api/chat/favorite` - 收藏对话

### 其他
- `GET /api/captcha` - 获取验证码
- `POST /api/email/send` - 发送邮件
- `GET /api/health` - 健康检查

---

## 🛠️ 调试技巧

### 1. 查看网络请求
打开浏览器开发者工具（F12）：
- **Request URL**：确认请求的URL是否正确
- **Status Code**：200表示成功，404表示路径错误，500表示服务器错误
- **Response**：查看服务器返回的错误信息

### 2. 跨域问题

如果看到CORS错误：
```
Access to fetch at 'xxx' from origin 'xxx' has been blocked by CORS policy
```

**解决方案**：
1. 后端添加CORS配置（Express）：
```javascript
import cors from 'cors';
app.use(cors({
  origin: ['https://yourdomain.com', 'http://yourdomain.com'],
  credentials: true
}));
```

2. 或者使用Nginx代理（推荐）：
```nginx
location /api/ {
    proxy_pass http://localhost:3000/;
    add_header Access-Control-Allow-Origin *;
    add_header Access-Control-Allow-Methods 'GET, POST, PUT, DELETE, OPTIONS';
}
```

### 3. Cookie/Session问题

如果使用Cookie认证，确保：
```javascript
// 前端请求时带上凭证
fetch('/api/user/login', {
  method: 'POST',
  credentials: 'include', // 重要！
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({...})
});
```

---

## 📋 配置检查清单

部署前检查：

- [ ] 找到所有API配置文件
- [ ] 修改API基础URL
- [ ] 删除所有 `localhost` 引用
- [ ] 检查所有fetch/axios请求
- [ ] 配置CORS（如果直接请求）
- [ ] 测试所有功能接口
- [ ] 检查Cookie/Token传递
- [ ] 查看浏览器控制台无错误
- [ ] 查看Network标签请求正常

---

## 📞 需要帮助？

### 如果还是无法调用API

**提供以下信息以便排查：**
1. 浏览器控制台的完整错误信息
2. Network标签中失败的请求详情
3. 请求的完整URL
4. 响应状态码
5. 后端日志（`pm2 logs`）
6. Nginx错误日志（`sudo tail -f /var/log/nginx/error.log`）

### 常见错误及解决方案

| 错误信息 | 原因 | 解决方案 |
|---------|------|---------|
| 404 Not Found | API路径错误 | 检查URL路径是否正确 |
| 500 Internal Server Error | 后端程序错误 | 查看PM2日志 |
| CORS Error | 跨域问题 | 配置CORS或使用Nginx代理 |
| 401 Unauthorized | 未登录或Token失效 | 检查认证逻辑 |
| Network Error | 网络连接失败 | 检查后端是否运行 |
| Timeout | 请求超时 | 检查后端性能或增加超时时间 |

---

## 🎯 推荐配置总结

### 开发环境
```javascript
// config/api.js
export const API_BASE_URL = 'http://localhost:3000';
```

### 生产环境
```javascript
// config/api.js
export const API_BASE_URL = '/api'; // 使用Nginx代理
```

### Nginx配置
```nginx
location /api/ {
    proxy_pass http://localhost:3000/;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

---

**记住：前端配置API地址是部署的关键步骤，务必仔细检查！**
