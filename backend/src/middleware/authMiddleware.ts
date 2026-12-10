import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../utils/appError.js';
import type { AuthTokenPayload } from '../services/authService.js';

export const AUTH_COOKIE_NAME = 'virallens_token';

export interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    email: string;
  };
}

export function extractTokenFromRequest(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }

  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim().length > 0) {
    return cookieToken.trim();
  }

  return null;
}

export function requireAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const token = extractTokenFromRequest(req);
  if (!token) {
    next(new AppError(401, 'Authentication required. Please log in.', 'UNAUTHORIZED'));
    return;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as AuthTokenPayload;
    if (!decoded || typeof decoded.sub !== 'string' || typeof decoded.email !== 'string') {
      next(new AppError(401, 'Invalid authentication token.', 'INVALID_TOKEN'));
      return;
    }

    req.user = {
      userId: decoded.sub,
      email: decoded.email,
    };
    next();
  } catch {
    next(new AppError(401, 'Session expired or invalid. Please log in again.', 'INVALID_TOKEN'));
  }
}

