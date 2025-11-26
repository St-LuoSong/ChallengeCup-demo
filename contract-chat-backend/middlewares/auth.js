import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'change_this_dev_secret';

export function signToken(user) {
  return jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (e) {
    return null;
  }
}

export function requireAuth(req, res, next) {
  const token = req.cookies?.auth_token;
  const payload = token ? verifyToken(token) : null;
  if (!payload) {
    return res.redirect('/Page/LoginPage/login.html');
  }
  req.user = payload;
  next();
}

export function getUserFromRequest(req) {
  const token = req.cookies?.auth_token;
  const payload = token ? verifyToken(token) : null;
  return payload || null;
}