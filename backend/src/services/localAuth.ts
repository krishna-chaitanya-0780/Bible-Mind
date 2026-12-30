import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Request, Response, NextFunction } from 'express';
import { appStore, StoredUser } from './appStore';

const SECRET_FILE = path.join(__dirname, '../../.jwt_secret');

function resolveJwtSecret(): string {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 32) {
    return process.env.JWT_SECRET.trim();
  }
  // Persist a strong CSPRNG secret in a gitignored local file so sessions survive dev restarts.
  try {
    if (fs.existsSync(SECRET_FILE)) {
      const existing = fs.readFileSync(SECRET_FILE, 'utf-8').trim();
      if (existing.length >= 64) return existing;
    }
    const generated = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(SECRET_FILE, generated, { encoding: 'utf-8', mode: 0o600 });
    return generated;
  } catch (err) {
    console.warn('[Auth] Could not persist local JWT secret; using process-local secret.');
    return crypto.randomBytes(48).toString('hex');
  }
}

const JWT_SECRET = resolveJwtSecret();
const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

export interface LocalJwtPayload {
  sub: string;
  email: string;
  name: string;
  tv: number;
}

export function signSessionToken(user: StoredUser): string {
  const payload: LocalJwtPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    tv: user.tokenVersion || 1
  };
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: TOKEN_TTL_SECONDS,
    issuer: 'bible-mind',
    algorithm: 'HS256'
  });
}

export function verifySessionToken(token: string): LocalJwtPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET, {
      issuer: 'bible-mind',
      algorithms: ['HS256']
    }) as LocalJwtPayload;
  } catch {
    return null;
  }
}

export function validatePasswordStrength(password: unknown): string | null {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[a-z]/.test(password)) {
    return 'Include at least one lowercase letter.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Include at least one uppercase letter.';
  }
  if (!/[0-9]/.test(password)) {
    return 'Include at least one number.';
  }
  return null;
}

export async function hashUserPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function checkUserPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function toPublicUser(user: StoredUser) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    preferredLanguage: user.preferredLanguage,
    readerFont: user.readerFont,
    unlockedAllBooks: user.unlockedAllBooks,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt
  };
}

export function getAuthenticatedUser(req: Request): StoredUser | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const decoded = verifySessionToken(auth.slice(7).trim());
  if (!decoded?.sub) return null;
  const user = appStore.findUserById(decoded.sub);
  if (!user) return null;
  // Verify tokenVersion for real server-side logout/session revocation
  if ((user.tokenVersion || 1) !== (decoded.tv || 1)) return null;
  return user;
}

export function getRequestOwnerId(req: Request): string | null {
  const user = getAuthenticatedUser(req);
  if (user) return user.id;
  const deviceId = (req.headers['x-device-id'] as string || '').trim();
  if (deviceId && /^[A-Za-z0-9_-]{6,64}$/.test(deviceId)) {
    return `guest:${deviceId}`;
  }
  return null;
}

export function requireLocalAuth(req: Request, res: Response, next: NextFunction): void {
  const user = getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ success: false, error: 'Sign in required for this action.' });
    return;
  }
  req.authUser = { id: user.id, email: user.email };
  next();
}
