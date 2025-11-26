// svg-captcha 类型定义（该包没有官方类型定义）
declare module 'svg-captcha' {
  export interface CaptchaOptions {
    size?: number; // 验证码长度
    ignoreChars?: string; // 忽略的字符
    noise?: number; // 噪声线条数
    color?: boolean; // 是否彩色
    background?: string; // 背景颜色
    width?: number; // 图片宽度
    height?: number; // 图片高度
    fontSize?: number; // 字体大小
    charPreset?: string; // 字符预设
  }

  export interface Captcha {
    data: string; // SVG 字符串
    text: string; // 验证码文本
  }

  export function create(options?: CaptchaOptions): Captcha;
  export function createMathExpr(options?: CaptchaOptions): Captcha;
  export function loadFont(url: string): void;
}

