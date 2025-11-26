import type { Application } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../../../config/db.js';
import logger from '../../../middlewares/logger.ts';
import {
  createMailTransporter,
  generateVerificationCode,
  SMTP_QQ_USER,
  SMTP_QQ_PASS,
  SMTP_163_USER,
  SMTP_163_PASS,
  getEmailCodeData,
  setEmailCodeData,
  deleteEmailCodeData,
  getCaptchaData,
  deleteCaptchaData,
  emailCodes,
} from '../auth/SMTP.ts';

export function registerRegisterRoutes(app: Application) {
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.post('/api/auth/register', async (req, res) => {
    try {
      const { 'college-id': collegeId, username, password, email, 'email-code': emailCode } = req.body || {};

      const errs = [];

      if (!/^\d{10}$/.test(String(collegeId || ''))) {
        errs.push('学号必须是10位数字');
      }

      if (!username || !/^[A-Za-z0-9_]{1,16}$/.test(username)) {
        errs.push('用户名仅允许字母、数字、下划线，最长16位');
      }

      const pwd = String(password || '');
      if (!/^[A-Za-z0-9]{1,16}$/.test(pwd) || !/[0-9]/.test(pwd) || !/[a-z]/.test(pwd) || !/[A-Z]/.test(pwd)) {
        errs.push('密码需为数字与字母组合且包含大小写，最长16位');
      }

      if (!email) {
        errs.push('邮箱必填');
      } else {
        const emailPattern = /^[A-Za-z0-9._%+-]+@(qq\.com|163\.com|126\.com|yeah\.net)$/;
        if (!emailPattern.test(email)) {
          errs.push('邮箱必须是QQ邮箱(@qq.com)或网易邮箱(@163.com, @126.com, @yeah.net)');
        }
      }

      if (!emailCode || !/^\d{6}$/.test(emailCode)) {
        errs.push('验证码必须是6位数字');
      } else {
        const codeData = getEmailCodeData(email);
        if (!codeData) {
          errs.push('验证码已过期或未发送，请重新获取');
        } else if (codeData.expires < Date.now()) {
          deleteEmailCodeData(email);
          errs.push('验证码已过期，请重新获取');
        } else if (codeData.code !== emailCode) {
          errs.push('验证码错误');
        }
      }

      if (errs.length) {
        return res.status(400).json({ error: errs.join('；') });
      }

      const [existing] = await pool.query<any[]>(
        'SELECT id FROM users WHERE username = ? OR email = ?',
        [username, email]
      );
      if (existing.length > 0) {
        return res.status(409).json({ error: '用户名或邮箱已存在' });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const [result] = await pool.query<any>(
        'INSERT INTO users (college_id, username, email, password_hash, role) VALUES (?, ?, ?, ?, ?)',
        [collegeId || null, username, email, passwordHash, 'user']
      );

      emailCodes.delete(email.toLowerCase());
      logger.info('用户注册成功', { userId: result.insertId, username });
      res.status(201).json({ id: result.insertId, username });
    } catch (error: any) {
      if (error?.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: '用户名或邮箱已存在' });
      }
      logger.error('注册失败', { error: error.message, code: error.code });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });

  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.post('/api/auth/send-email-code', async (req, res) => {
    try {
      const { email, captchaKey, captchaCode } = req.body || {};
      const emailStr = String(email || '').trim().toLowerCase();

      // 验证图形验证码
      if (!captchaKey || !captchaCode) {
        return res.status(400).json({ error: '请先完成图形验证码验证' });
      }

      const captchaData = getCaptchaData(captchaKey);
      if (!captchaData) {
        return res.status(400).json({ error: '验证码已过期，请刷新后重试' });
      }

      if (captchaData.expires < Date.now()) {
        deleteCaptchaData(captchaKey);
        return res.status(400).json({ error: '验证码已过期，请刷新后重试' });
      }

      const isValid = captchaData.code.toLowerCase() === String(captchaCode).toLowerCase().trim();
      if (!isValid) {
        deleteCaptchaData(captchaKey);
        return res.status(400).json({ error: '图形验证码错误' });
      }

      deleteCaptchaData(captchaKey);

      const emailPattern = /^[A-Za-z0-9._%+-]+@(qq\.com|163\.com|126\.com|yeah\.net)$/;
      if (!emailPattern.test(emailStr)) {
        return res.status(400).json({ error: '邮箱必须是QQ邮箱(@qq.com)或网易邮箱(@163.com, @126.com, @yeah.net)' });
      }

      const transporter = createMailTransporter(emailStr);
      if (!transporter) {
        const isQQ = emailStr.includes('@qq.com');
        const is163 = emailStr.includes('@163.com') || emailStr.includes('@126.com') || emailStr.includes('@yeah.net');

        if (isQQ && (!SMTP_QQ_USER || !SMTP_QQ_PASS)) {
          return res.status(500).json({ error: 'QQ邮箱SMTP服务未配置，请联系管理员' });
        } else if (is163 && (!SMTP_163_USER || !SMTP_163_PASS)) {
          return res.status(500).json({ error: '网易邮箱SMTP服务未配置，请联系管理员' });
        } else {
          return res.status(500).json({ error: '邮件服务未配置，请联系管理员' });
        }
      }

      const existingCode = getEmailCodeData(emailStr);
      if (existingCode && existingCode.lastSent && Date.now() - existingCode.lastSent < 60000) {
        const remaining = Math.ceil((60000 - (Date.now() - existingCode.lastSent)) / 1000);
        return res.status(429).json({ error: `验证码发送过于频繁，请${remaining}秒后再试` });
      }

      const code = generateVerificationCode();
      const expires = Date.now() + 10 * 60 * 1000;

      setEmailCodeData(emailStr, {
        code,
        expires,
        lastSent: Date.now(),
      });

      const fromEmail = emailStr.includes('@qq.com') ? SMTP_QQ_USER : SMTP_163_USER;

      try {
        await transporter.sendMail({
          from: `"Contract Chat" <${fromEmail}>`,
          to: emailStr,
          subject: 'Contract Chat 注册验证码',
          html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 20px; border-radius: 10px 10px 0 0; text-align: center;">
              <h2 style="color: white; margin: 0;">Contract Chat</h2>
            </div>
            <div style="background: #fff; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
              <h3 style="color: #333; margin-top: 0;">注册验证码</h3>
              <p style="color: #666; line-height: 1.6;">您好！</p>
              <p style="color: #666; line-height: 1.6;">您正在注册 Contract Chat 账号，验证码为：</p>
              <div style="background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%); padding: 25px; text-align: center; margin: 25px 0; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                <h1 style="color: #007bff; font-size: 36px; margin: 0; letter-spacing: 8px; font-weight: bold;">${code}</h1>
              </div>
              <p style="color: #666; line-height: 1.6;">验证码有效期为 <strong style="color: #dc3545;">10分钟</strong>，请勿泄露给他人。</p>
              <p style="color: #666; line-height: 1.6;">如非本人操作，请忽略此邮件。</p>
              <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
              <p style="color: #999; font-size: 12px; margin: 0;">此邮件由系统自动发送，请勿回复。</p>
            </div>
          </div>
        `,
          text: `Contract Chat 注册验证码：${code}，有效期10分钟。如非本人操作，请忽略此邮件。`
        });

        logger.info('验证码已发送', { email: emailStr });
        res.json({ ok: true, message: '验证码已发送到您的邮箱' });
      } catch (mailError) {
        logger.error('发送邮件失败', {
          email: emailStr,
          // @ts-expect-error TS(2571): Object is of type 'unknown'.
          error: mailError.message,
          // @ts-expect-error TS(2571): Object is of type 'unknown'.
          code: mailError.code,
        });
        return res.status(500).json({ error: '邮件发送失败，请稍后重试' });
      }
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('发送验证码失败', { error: e.message, stack: e.stack });
      res.status(500).json({ error: '服务器内部错误' });
    }
  });
}
