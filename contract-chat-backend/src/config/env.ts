import dotenv from 'dotenv';

// 在进程启动时加载 .env
dotenv.config();

export const Config = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT || 3000),
  MAX_REQUEST_SIZE: process.env.MAX_REQUEST_SIZE || '10mb',
  ALLOWED_ORIGINS: (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean),
  DB: {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'contract_chat',
  },
  ADMIN: {
    username: process.env.ADMIN_USERNAME || 'admin',
    password: process.env.ADMIN_PASSWORD || 'Admin123',
    email: process.env.ADMIN_EMAIL || 'admin@example.com',
    collegeId: process.env.ADMIN_COLLEGE_ID || '0000000000',
  },
} as const;
