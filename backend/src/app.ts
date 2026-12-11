import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { openApiSpec } from './docs/openapi.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';
import authRoutes from './routes/authRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import documentRoutes from './routes/documentRoutes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    }),
  );

  const allowedOrigins = new Set(
    env.FRONTEND_URL.split(',')
      .map((origin) => origin.trim().replace(/\/+$/, ''))
      .concat(['http://localhost:3000', 'http://127.0.0.1:3000']),
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalized = origin.replace(/\/+$/, '');
        let allowed = allowedOrigins.has(normalized);
        if (!allowed) {
          try {
            const { protocol, hostname } = new URL(normalized);
            allowed = protocol === 'https:' && hostname.endsWith('.vercel.app');
          } catch {
            allowed = false;
          }
        }
        callback(null, allowed);
      },
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  const healthHandler = (_req: express.Request, res: express.Response) => {
    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        service: 'virallens-backend',
        timestamp: new Date().toISOString(),
      },
    });
  };

  app.get('/api/health', healthHandler);
  app.get('/health', healthHandler);

  app.get('/api/docs.json', (_req, res) => {
    res.status(200).json(openApiSpec);
  });
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use('/api/auth', authRoutes);
  app.use('/api/documents', documentRoutes);
  app.use('/api/chat', chatRoutes);

  // NEXT_PUBLIC_API_URL is often set to the Render origin without `/api`.
  app.use('/auth', authRoutes);
  app.use('/documents', documentRoutes);
  app.use('/chat', chatRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

