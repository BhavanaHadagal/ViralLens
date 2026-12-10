import type { CookieOptions, Response } from 'express';
import { env } from '../config/env.js';
import { AUTH_COOKIE_NAME, type AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { getCurrentUser, loginUser, registerUser } from '../services/authService.js';
import { AppError } from '../utils/appError.js';
import type { LoginInput, RegisterInput } from '../validators/authValidator.js';

function getAuthCookieOptions(): CookieOptions {
  const isProd = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

export async function register(req: AuthenticatedRequest, res: Response): Promise<void> {
  const result = await registerUser(req.body as RegisterInput);
  res.cookie(AUTH_COOKIE_NAME, result.token, getAuthCookieOptions());
  res.status(201).json({
    success: true,
    data: {
      user: result.user,
      token: result.token,
    },
  });
}

export async function login(req: AuthenticatedRequest, res: Response): Promise<void> {
  const result = await loginUser(req.body as LoginInput);
  res.cookie(AUTH_COOKIE_NAME, result.token, getAuthCookieOptions());
  res.status(200).json({
    success: true,
    data: {
      user: result.user,
      token: result.token,
    },
  });
}

export async function logout(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const isProd = env.NODE_ENV === 'production';
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
  });
  res.status(200).json({
    success: true,
    data: { message: 'Logged out successfully.' },
  });
}

export async function me(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.', 'UNAUTHORIZED');
  }
  const user = await getCurrentUser(req.user.userId);
  res.status(200).json({
    success: true,
    data: { user },
  });
}

