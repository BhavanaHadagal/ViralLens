import { Router } from 'express';
import { login, logout, me, register } from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { authRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { loginSchema, registerSchema } from '../validators/authValidator.js';

const authRoutes = Router();

authRoutes.post('/register', authRateLimiter, validateBody(registerSchema), asyncHandler(register));
authRoutes.post('/login', authRateLimiter, validateBody(loginSchema), asyncHandler(login));
authRoutes.post('/logout', asyncHandler(logout));
authRoutes.get('/me', requireAuth, asyncHandler(me));

export default authRoutes;

