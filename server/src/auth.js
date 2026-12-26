import jwt from 'jsonwebtoken';
import { HttpError } from './http.js';
import { User } from './models/User.js';

export function signToken(user) {
  return jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '30d' });
}

export async function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  let payload;
  try {
    if (scheme !== 'Bearer') throw new Error('no token');
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw new HttpError(401, 'Please log in again.');
  }
  req.user = await User.findById(payload.sub);
  if (!req.user) throw new HttpError(401, 'Please log in again.');
  next();
}
