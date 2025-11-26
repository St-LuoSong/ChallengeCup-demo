// =============================================================================
// 日志配置模块
// =============================================================================
import winston from 'winston';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 日志级别配置
const logLevel: string = process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug');

// 日志格式
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  winston.format.json()
);

// 控制台输出格式（开发环境）
const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    let msg = `${timestamp} [${level}]: ${message}`;
    if (Object.keys(meta).length > 0) {
      // 过滤敏感信息
      const sanitizedMeta = sanitizeMeta(meta);
      if (Object.keys(sanitizedMeta).length > 0) {
        msg += ` ${JSON.stringify(sanitizedMeta)}`;
      }
    }
    return msg;
  })
);

// 过滤敏感信息
function sanitizeMeta(meta: Record<string, any>): Record<string, any> {
  const sensitiveKeys = ['password', 'password_hash', 'token', 'auth_token', 'captchaKey', 'captchaCode', 'emailCode', 'code'];
  const sanitized = { ...meta };
  
  for (const key of sensitiveKeys) {
    if (sanitized[key]) {
      sanitized[key] = '***';
    }
  }
  
  // 递归处理嵌套对象
  for (const key in sanitized) {
    if (typeof sanitized[key] === 'object' && sanitized[key] !== null) {
      sanitized[key] = sanitizeMeta(sanitized[key]);
    }
  }
  
  return sanitized;
}

// 确保logs目录存在
const logsDir = path.join(__dirname, 'logs');
try {
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
  }
} catch (e) {
  // 如果无法创建logs目录，继续使用控制台输出
}

// 创建logger实例
const logger = winston.createLogger({
  level: logLevel,
  format: logFormat,
  defaultMeta: { service: 'contract-chat-backend' },
  transports: [],
});

// 只有在logs目录存在时才添加文件传输
if (fs.existsSync(logsDir)) {
  logger.add(new winston.transports.File({
    filename: path.join(logsDir, 'error.log'),
    level: 'error',
    maxsize: 5242880, // 5MB
    maxFiles: 5,
  }));
  
  logger.add(new winston.transports.File({
    filename: path.join(logsDir, 'combined.log'),
    maxsize: 5242880, // 5MB
    maxFiles: 5,
  }));
}

// 开发环境添加控制台输出
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: consoleFormat,
  }));
}

// 生产环境只输出warn和error到控制台
if (process.env.NODE_ENV === 'production') {
  logger.add(new winston.transports.Console({
    level: 'warn',
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.json()
    ),
  }));
}

export default logger;

