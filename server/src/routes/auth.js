import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { User } from '../models/User.js';
import { requireAuth, signToken } from '../auth.js';
import { HttpError, text } from '../http.js';

const router = Router();
const publicUser = (user) => ({ id: user.id, name: user.name, email: user.email });

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: { error: 'Too many attempts. Wait 15 minutes and try again.' },
});

function password(value) {
  if (typeof value !== 'string' || value.length < 8) throw new HttpError(400, 'Password needs at least 8 characters.');
  // bcrypt ignores everything after 72 bytes
  if (Buffer.byteLength(value) > 72) throw new HttpError(400, 'Password is too long.');
  return value;
}

router.post('/register', limiter, async (req, res) => {
  const body = req.body || {};
  const name = text(body.name, 'Name', { max: 60, required: true });
  const email = text(body.email, 'Email', { max: 120, required: true }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Enter a valid email address.');
  const passwordHash = await bcrypt.hash(password(body.password), 11);
  try {
    const user = await User.create({ name, email, passwordHash });
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch (error) {
    if (error.code === 11000) throw new HttpError(409, 'That email already has an account. Log in instead.');
    throw error;
  }
});

router.post('/login', limiter, async (req, res) => {
  const body = req.body || {};
  const email = text(body.email, 'Email', { required: true }).toLowerCase();
  const user = await User.findOne({ email });
  const ok = user && typeof body.password === 'string' && (await bcrypt.compare(body.password, user.passwordHash));
  if (!ok) throw new HttpError(401, 'Email or password is incorrect.');
  res.json({ token: signToken(user), user: publicUser(user) });
});

router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

export default router;
