import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import type { AuthRequest } from '../types/index.d.ts';

const JWT_SECRET: string = process.env.JWT_SECRET || 'change_this_dev_secret';

export interface JWTPayload {
  id: number;
  username: string;
}

export function signToken(user: { id: number; username: string }): string {
  return jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyToken(token: string): JWTPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as JWTPayload;
  } catch (e) {
    return null;
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = req.cookies?.auth_token;
  const payload = token ? verifyToken(token) : null;
  if (!payload) {
    return res.redirect('/Page/LoginPage/login.html');
  }
  (req as AuthRequest).user = payload;
  next();
}

export function getUserFromRequest(req: Request): JWTPayload | null {
  const token = req.cookies?.auth_token;
  const payload = token ? verifyToken(token) : null;
  return payload || null;
}

