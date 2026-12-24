import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { getDb, sanitizeUser } from '../db/store';
import { PublicUser, UserRole } from '../types/domain';
import { AppError } from './errorHandler';

declare global {
  namespace Express {
    interface Request {
      user?: PublicUser;
    }
  }
}

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  email: string;
}

export function signAccessToken(user: { id: string; role: UserRole; email: string }): string {
  return jwt.sign({ sub: user.id, role: user.role, email: user.email }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export function signRefreshToken(user: { id: string; role: UserRole; email: string }): string {
  return jwt.sign({ sub: user.id, role: user.role, email: user.email }, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new AppError(401, 'UNAUTHORIZED', 'Authentication token is required.'));
    return;
  }

  const token = authHeader.slice(7).trim();
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
    const db = getDb();
    const user = db.users.find((u) => u.id === payload.sub && u.isActive);
    if (!user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Account is unavailable or revoked.'));
      return;
    }
    req.user = sanitizeUser(user);
    next();
  } catch {
    next(new AppError(401, 'INVALID_TOKEN', 'Access token is invalid or expired.'));
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }
  const token = authHeader.slice(7).trim();
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
    const db = getDb();
    const user = db.users.find((u) => u.id === payload.sub && u.isActive);
    if (user) {
      req.user = sanitizeUser(user);
    }
  } catch {
    // ignore invalid optional token
  }
  next();
}

export function requireRoles(...allowed: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
      return;
    }
    if (req.user.role === 'admin' || allowed.includes(req.user.role)) {
      next();
      return;
    }
    next(
      new AppError(
        403,
        'FORBIDDEN',
        `Your role (${req.user.role}) does not have permission to perform this action.`
      )
    );
  };
}
