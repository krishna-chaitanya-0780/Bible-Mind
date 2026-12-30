import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { appStore, generateId, StoredUser } from '../services/appStore';
import {
  checkUserPassword,
  getAuthenticatedUser,
  hashUserPassword,
  signSessionToken,
  toPublicUser,
  validatePasswordStrength
} from '../services/localAuth';

const router = Router();

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: { success: false, error: 'Too many authentication attempts. Please wait a few minutes and try again.' },
  standardHeaders: true,
  legacyHeaders: false
});

function normalizeEmail(email: string): string {
  return String(email || '').trim().toLowerCase().replace(/[<>]/g, '');
}

router.post('/register', authLimiter, async (req: Request, res: Response) => {
  try {
    const { email, password, name, preferredLanguage } = req.body || {};
    const cleanEmail = normalizeEmail(email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 160) {
      res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
      return;
    }

    const pwErr = validatePasswordStrength(password);
    if (pwErr) {
      res.status(400).json({ success: false, error: pwErr });
      return;
    }

    if (appStore.findUserByEmail(cleanEmail)) {
      res.status(409).json({ success: false, error: 'An account with this email already exists.' });
      return;
    }

    const lang = ['en', 'te', 'hi', 'he', 'el'].includes(preferredLanguage) ? preferredLanguage : 'te';
    const safeName = String(name || cleanEmail.split('@')[0])
      .trim()
      .replace(/[<>]/g, '')
      .slice(0, 80);

    const user: StoredUser = {
      id: generateId('usr'),
      email: cleanEmail,
      name: safeName || 'Reader',
      passwordHash: await hashUserPassword(String(password)),
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
      preferredLanguage: lang,
      readerFont: 'Newsreader',
      unlockedAllBooks: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      tokenVersion: 1
    };

    appStore.upsertUser(user);
    const token = signSessionToken(user);

    res.status(201).json({
      success: true,
      data: {
        user: toPublicUser(user),
        token
      },
      message: 'Account created securely. All books and synced notes are unlocked.'
    });
  } catch (err) {
    console.error('[Auth] Register error:', err);
    res.status(500).json({ success: false, error: 'Could not create account.' });
  }
});

router.post('/login', authLimiter, async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body || {};
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail || !password) {
      res.status(400).json({ success: false, error: 'Email and password are required.' });
      return;
    }

    const user = appStore.findUserByEmail(cleanEmail);
    if (!user) {
      res.status(401).json({ success: false, error: 'Invalid email or password.' });
      return;
    }

    // Account lockout check against brute force
    if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
      const minsLeft = Math.max(1, Math.ceil((new Date(user.lockedUntil).getTime() - Date.now()) / 60000));
      res.status(423).json({
        success: false,
        error: `Account temporarily locked after multiple failed attempts. Try again in ${minsLeft} minute(s).`
      });
      return;
    }

    const ok = await checkUserPassword(String(password), user.passwordHash);
    if (!ok) {
      const attempts = (user.failedLoginAttempts || 0) + 1;
      user.failedLoginAttempts = attempts;
      if (attempts >= MAX_FAILED_ATTEMPTS) {
        user.lockedUntil = new Date(Date.now() + LOCK_DURATION_MS).toISOString();
      }
      appStore.upsertUser(user);
      const remaining = Math.max(0, MAX_FAILED_ATTEMPTS - attempts);
      res.status(401).json({
        success: false,
        error:
          remaining > 0
            ? `Invalid email or password. ${remaining} attempt(s) remaining before temporary lock.`
            : 'Too many failed attempts. Account locked for 15 minutes.'
      });
      return;
    }

    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    user.lastLoginAt = new Date().toISOString();
    if (!user.tokenVersion) user.tokenVersion = 1;
    appStore.upsertUser(user);

    const token = signSessionToken(user);
    res.json({
      success: true,
      data: {
        user: toPublicUser(user),
        token
      }
    });
  } catch (err) {
    console.error('[Auth] Login error:', err);
    res.status(500).json({ success: false, error: 'Could not sign in.' });
  }
});

router.post('/logout', (req: Request, res: Response) => {
  const user = getAuthenticatedUser(req);
  if (user) {
    // Rotate tokenVersion so the issued JWT cannot be reused
    user.tokenVersion = (user.tokenVersion || 1) + 1;
    appStore.upsertUser(user);
  }
  res.json({ success: true, message: 'Signed out and session revoked.' });
});

router.get('/me', (req: Request, res: Response) => {
  const user = getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ success: false, error: 'Not signed in.' });
    return;
  }
  res.json({ success: true, data: { user: toPublicUser(user) } });
});

router.patch('/preferences', (req: Request, res: Response) => {
  const user = getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ success: false, error: 'Sign in required.' });
    return;
  }
  const { preferredLanguage, readerFont, name } = req.body || {};
  if (['en', 'te', 'hi', 'he', 'el'].includes(preferredLanguage)) {
    user.preferredLanguage = preferredLanguage;
  }
  if (typeof readerFont === 'string' && readerFont.trim()) {
    user.readerFont = readerFont.trim().slice(0, 60);
  }
  if (typeof name === 'string' && name.trim()) {
    user.name = name.trim().replace(/[<>]/g, '').slice(0, 80);
  }
  appStore.upsertUser(user);
  res.json({ success: true, data: { user: toPublicUser(user) } });
});

export default router;
