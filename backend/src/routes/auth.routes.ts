import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';
import { getDb, newId, recordAudit, sanitizeUser, saveDb } from '../db/store';
import { authenticate, signAccessToken, signRefreshToken, AccessTokenPayload } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  fullName: z.string().min(2).max(100),
  phone: z.string().min(7).max(20).optional().default('+91-90000-00000'),
  role: z.enum(['prospective_tenant', 'owner', 'broker']).default('prospective_tenant'),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

authRouter.post('/register', (req, res, next) => {
  try {
    const body = registerSchema.parse(req.body);
    const db = getDb();
    const exists = db.users.some((u) => u.email.toLowerCase() === body.email.toLowerCase());
    if (exists) {
      throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    }

    const user = {
      id: newId('usr'),
      email: body.email.toLowerCase(),
      passwordHash: bcrypt.hashSync(body.password, 10),
      fullName: body.fullName,
      phone: body.phone,
      role: body.role,
      avatarColor: body.role === 'owner' ? '#a78bfa' : body.role === 'broker' ? '#38bdf8' : '#00f5d4',
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    db.refreshTokens.push({
      id: newId('rt'),
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      createdAt: new Date().toISOString(),
    });
    saveDb();

    recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'USER_REGISTERED',
      resourceType: 'user',
      resourceId: user.id,
      requestId: req.requestId,
      details: { role: user.role },
    });

    res.status(201).json({
      data: { user: sanitizeUser(user), accessToken, refreshToken },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const db = getDb();
    const user = db.users.find((u) => u.email.toLowerCase() === body.email.toLowerCase());
    if (!user || !user.isActive || !bcrypt.compareSync(body.password, user.passwordHash)) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    db.refreshTokens.push({
      id: newId('rt'),
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      createdAt: new Date().toISOString(),
    });
    saveDb();

    recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'USER_LOGIN',
      resourceType: 'user',
      resourceId: user.id,
      requestId: req.requestId,
      details: {},
    });

    res.json({
      data: { user: sanitizeUser(user), accessToken, refreshToken },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', (req, res, next) => {
  try {
    const refreshToken = String(req.body?.refreshToken ?? '');
    if (!refreshToken) {
      throw new AppError(400, 'MISSING_REFRESH_TOKEN', 'Refresh token is required.');
    }

    const payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as AccessTokenPayload;
    const db = getDb();
    const hashed = hashToken(refreshToken);
    const record = db.refreshTokens.find((rt) => rt.tokenHash === hashed && !rt.revokedAt);
    if (!record) {
      throw new AppError(401, 'REVOKED_TOKEN', 'Refresh token has been revoked or is invalid.');
    }

    const user = db.users.find((u) => u.id === payload.sub && u.isActive);
    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Account no longer active.');
    }

    record.revokedAt = new Date().toISOString();
    const newAccessToken = signAccessToken(user);
    const newRefreshToken = signRefreshToken(user);
    db.refreshTokens.push({
      id: newId('rt'),
      userId: user.id,
      tokenHash: hashToken(newRefreshToken),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      createdAt: new Date().toISOString(),
    });
    saveDb();

    res.json({
      data: { accessToken: newAccessToken, refreshToken: newRefreshToken },
    });
  } catch (err) {
    next(err instanceof AppError ? err : new AppError(401, 'INVALID_REFRESH_TOKEN', 'Invalid refresh token.'));
  }
});

authRouter.post('/logout', authenticate, (req, res) => {
  const refreshToken = String(req.body?.refreshToken ?? '');
  if (refreshToken) {
    const db = getDb();
    const record = db.refreshTokens.find((rt) => rt.tokenHash === hashToken(refreshToken));
    if (record) {
      record.revokedAt = new Date().toISOString();
      saveDb();
    }
  }
  recordAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'USER_LOGOUT',
    resourceType: 'user',
    resourceId: req.user!.id,
    requestId: req.requestId,
    details: {},
  });
  res.json({ data: { loggedOut: true } });
});

authRouter.get('/me', authenticate, (req, res) => {
  const db = getDb();
  const unreadNotifications = db.notifications.filter((n) => n.userId === req.user!.id && !n.read).length;
  res.json({ data: { user: req.user, unreadNotifications } });
});

authRouter.get('/notifications', authenticate, (req, res) => {
  const db = getDb();
  const items = db.notifications.filter((n) => n.userId === req.user!.id);
  res.json({ data: items });
});

authRouter.patch('/notifications/:id/read', authenticate, (req, res, next) => {
  const db = getDb();
  const item = db.notifications.find((n) => n.id === req.params.id && n.userId === req.user!.id);
  if (!item) {
    next(new AppError(404, 'NOT_FOUND', 'Notification not found.'));
    return;
  }
  item.read = true;
  saveDb();
  res.json({ data: item });
});
