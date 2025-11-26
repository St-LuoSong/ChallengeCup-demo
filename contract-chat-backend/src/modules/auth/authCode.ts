import type { Application } from 'express';
import svgCaptcha from 'svg-captcha';
import logger from '../../../middlewares/logger.ts';
import { getCaptchaData, setCaptchaData, deleteCaptchaData, captchaCodes } from './SMTP.ts';

// 验证码相关路由注册（图形验证码 + 滑块验证码）
export function registerAuthCodeRoutes(app: Application) {
  // 生成图形验证码（用于注册时）
  // @ts-expect-error TS(6133): 'req' is declared but its value is never read.
  app.get('/api/auth/captcha/image', (req, res) => {
    try {
      const captcha = svgCaptcha.create({
        size: 4, // 验证码长度
        ignoreChars: '0o1il', // 忽略容易混淆的字符
        noise: 2, // 噪声线条数
        color: true, // 彩色
        background: '#f0f0f0' // 背景色
      });

      const code = captcha.text.toLowerCase();
      const key = `img_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      const expires = Date.now() + 5 * 60 * 1000; // 5分钟过期

      setCaptchaData(key, { code, expires });

      logger.debug('生成图形验证码', { key, expiresAt: new Date(expires).toISOString() });
      res.json({ svg: captcha.data, key });
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('生成图形验证码失败', { error: e.message });
      res.status(500).json({ error: '生成验证码失败' });
    }
  });

  // 验证图形验证码
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.post('/api/auth/captcha/image/verify', (req, res) => {
    try {
      const { key, code } = req.body || {};

      if (!key || !code) {
        return res.status(400).json({ error: '缺少验证码信息' });
      }

      const captchaData = getCaptchaData(key);
      if (!captchaData) {
        return res.status(400).json({ error: '验证码已过期或不存在' });
      }

      if (captchaData.expires < Date.now()) {
        deleteCaptchaData(key);
        return res.status(400).json({ error: '验证码已过期' });
      }

      const isValid = captchaData.code.toLowerCase() === String(code).toLowerCase().trim();

      if (isValid) {
        deleteCaptchaData(key);
        logger.debug('图形验证码验证成功', { key });
        res.json({ ok: true });
      } else {
        logger.debug('图形验证码验证失败', { key });
        res.status(400).json({ error: '验证码错误' });
      }
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('验证图形验证码失败', { error: e.message });
      res.status(500).json({ error: '验证失败' });
    }
  });

  // 生成滑块验证码（用于登录时）
  // @ts-expect-error TS(6133): 'req' is declared but its value is never read.
  app.get('/api/auth/captcha/slider', (req, res) => {
    try {
      const key = `slider_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      // 生成一个0-270之间的随机位置（滑块轨道长度约300px）
      const targetX = Math.floor(Math.random() * 270);
      const expires = Date.now() + 5 * 60 * 1000; // 5分钟过期

      setCaptchaData(key, { code: targetX, expires, type: 'slider' });

      logger.debug('生成滑块验证码', { key, targetX, expiresAt: new Date(expires).toISOString() });
      res.json({ key, targetX });
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('生成滑块验证码失败', { error: e.message });
      res.status(500).json({ error: '生成验证码失败' });
    }
  });

  // 验证滑块验证码
  // @ts-expect-error TS(7030): Not all code paths return a value.
  app.post('/api/auth/captcha/slider/verify', (req, res) => {
    try {
      const { key, x } = req.body || {};

      if (!key || x === undefined) {
        return res.status(400).json({ error: '缺少验证码信息' });
      }

      const captchaData = captchaCodes.get(key);
      if (!captchaData || captchaData.type !== 'slider') {
        return res.status(400).json({ error: '验证码已过期或不存在' });
      }

      if (captchaData.expires < Date.now()) {
        captchaCodes.delete(key);
        return res.status(400).json({ error: '验证码已过期' });
      }

      const targetX = captchaData.code;
      const userX = parseInt(x);
      // 允许±5px的误差
      const isValid = Math.abs(userX - targetX) <= 5;

      if (isValid) {
        captchaCodes.delete(key);
        logger.debug('滑块验证码验证成功', { key, userX, targetX });
        res.json({ ok: true });
      } else {
        logger.debug('滑块验证码验证失败', { key, userX, targetX });
        res.status(400).json({ error: '验证失败，请重试' });
      }
    } catch (e) {
      // @ts-expect-error TS(2571): Object is of type 'unknown'.
      logger.error('验证滑块验证码失败', { error: e.message });
      res.status(500).json({ error: '验证失败' });
    }
  });
}

