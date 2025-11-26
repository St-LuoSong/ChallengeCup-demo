// src/utils/smtpAndCaptcha.ts
import nodemailer from 'nodemailer';
import logger from '../../../middlewares/logger.ts';

// =============================================================================
// SMTP邮件服务配置
// =============================================================================

// QQ邮箱配置
const SMTP_QQ_HOST = process.env.SMTP_QQ_HOST || 'smtp.qq.com';
const SMTP_QQ_PORT = parseInt(process.env.SMTP_QQ_PORT || '587');
const SMTP_QQ_USER = process.env.SMTP_QQ_USER;
const SMTP_QQ_PASS = process.env.SMTP_QQ_PASS;

// 网易邮箱配置
const SMTP_163_HOST = process.env.SMTP_163_HOST || 'smtp.163.com';
const SMTP_163_PORT = parseInt(process.env.SMTP_163_PORT || '587');
const SMTP_163_USER = process.env.SMTP_163_USER;
const SMTP_163_PASS = process.env.SMTP_163_PASS;

// 创建邮件传输器
function createMailTransporter(email: any) {
  const emailLower = email.toLowerCase();

  if (emailLower.includes('@qq.com')) {
    if (!SMTP_QQ_USER || !SMTP_QQ_PASS) return null;
    return nodemailer.createTransport({
      host: SMTP_QQ_HOST,
      port: SMTP_QQ_PORT,
      secure: SMTP_QQ_PORT === 465,
      auth: { user: SMTP_QQ_USER, pass: SMTP_QQ_PASS }
    });
  } else if (emailLower.includes('@163.com') || emailLower.includes('@126.com') || emailLower.includes('@yeah.net')) {
    if (!SMTP_163_USER || !SMTP_163_PASS) return null;
    return nodemailer.createTransport({
      host: SMTP_163_HOST,
      port: SMTP_163_PORT,
      secure: SMTP_163_PORT === 465,
      auth: { user: SMTP_163_USER, pass: SMTP_163_PASS }
    });
  }

  return null;
}

// 检查SMTP配置
function checkSMTPConfig() {
  if (SMTP_QQ_USER && SMTP_QQ_PASS) {
    logger.info('QQ邮箱SMTP服务已配置');
  } else {
    logger.warn('QQ邮箱SMTP服务未配置（SMTP_QQ_USER和SMTP_QQ_PASS环境变量）');
  }

  if (SMTP_163_USER && SMTP_163_PASS) {
    logger.info('网易邮箱SMTP服务已配置');
  } else {
    logger.warn('网易邮箱SMTP服务未配置（SMTP_163_USER和SMTP_163_PASS环境变量）');
  }

  logger.debug('SMTP配置检查完成', {
    hasQQ: Boolean(SMTP_QQ_USER && SMTP_QQ_PASS),
    has163: Boolean(SMTP_163_USER && SMTP_163_PASS),
  });
}

// =============================================================================
// 邮箱验证码管理
// =============================================================================

const emailCodes = new Map<any, any>();

function generateVerificationCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// 统一的邮箱验证码 CRUD 封装，兼容现有 { code, expires, lastSent? } 结构
function getEmailCodeData(email: string) {
  return emailCodes.get(email.toLowerCase());
}

function setEmailCodeData(email: string, data: any) {
  emailCodes.set(email.toLowerCase(), data);
}

function deleteEmailCodeData(email: string) {
  emailCodes.delete(email.toLowerCase());
}

// 清理过期邮箱验证码
setInterval(() => {
  const now = Date.now();
  for (const [email, data] of emailCodes.entries()) {
    if (data.expires < now) {
      emailCodes.delete(email);
    }
  }
}, 60000);

// =============================================================================
// 验证码管理（图形验证码和滑块验证码）
// =============================================================================

const captchaCodes = new Map<any, any>();

// 统一的验证码 CRUD 封装，兼容现有 { code, expires, type? } 结构
function getCaptchaData(key: string) {
  return captchaCodes.get(key);
}

function setCaptchaData(key: string, data: any) {
  captchaCodes.set(key, data);
}

function deleteCaptchaData(key: string) {
  captchaCodes.delete(key);
}

// 清理过期图形验证码
setInterval(() => {
  const now = Date.now();
  for (const [key, data] of captchaCodes.entries()) {
    if (data.expires < now) {
      captchaCodes.delete(key);
    }
  }
}, 60000);

// 仅导出当前项目中真正使用到的配置与方法，其余作为内部实现保留
export {
  SMTP_QQ_USER,
  SMTP_QQ_PASS,
  SMTP_163_USER,
  SMTP_163_PASS,
  createMailTransporter,
  checkSMTPConfig,
  emailCodes,
  generateVerificationCode,
  captchaCodes,
  getEmailCodeData,
  setEmailCodeData,
  deleteEmailCodeData,
  getCaptchaData,
  setCaptchaData,
  deleteCaptchaData,
};
