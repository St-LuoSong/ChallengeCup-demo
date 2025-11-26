// =============================================================================
// Server 相关类型定义
// =============================================================================

import { Request, Response } from 'express';
import { Transporter } from 'nodemailer';

// 邮箱验证码数据结构
export interface EmailCodeData {
  code: string;
  expires: number;
}

// 验证码数据结构
export interface CaptchaCodeData {
  code: string;
  expires: number;
}

// 登录锁定结果
export interface LoginLockResult {
  locked: boolean;
  permanent?: boolean;
  lockTime?: number;
  message?: string;
}

// IP 列表检查结果
export interface IpListCheckResult {
  blocked: boolean;
  whitelisted?: boolean;
  reason?: string;
}

// 邮件传输器创建函数类型
export type MailTransporterCreator = (email: string) => Transporter | null;

