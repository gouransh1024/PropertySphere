import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { requestIdMiddleware } from './middleware/requestId';
import { errorHandler } from './middleware/errorHandler';
import { authRouter } from './routes/auth.routes';
import { propertiesRouter } from './routes/properties.routes';
import { lifecycleRouter } from './routes/lifecycle.routes';
import { operationsRouter } from './routes/operations.routes';
import { getDb } from './db/store';

export function createApp() {
  const app = express();
  const startedAt = Date.now();
  let requestCount = 0;

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN === '*' ? true : [env.CORS_ORIGIN, 'http://localhost:3000', 'http://127.0.0.1:3000'],
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(requestIdMiddleware);

  app.use((req, res, next) => {
    requestCount += 1;
    const t0 = Date.now();
    res.on('finish', () => {
      if (process.env.NODE_ENV !== 'test') {
        console.log(
          JSON.stringify({
            ts: new Date().toISOString(),
            level: 'info',
            requestId: req.requestId,
            method: req.method,
            path: req.originalUrl,
            status: res.statusCode,
            ms: Date.now() - t0,
          })
        );
      }
    });
    next();
  });

  // Health, readiness & lightweight metrics
  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'propertysphere-api',
      version: '1.0.0',
      uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    });
  });

  app.get('/ready', (_req, res) => {
    const db = getDb();
    res.json({
      status: 'ready',
      database: 'connected',
      entities: {
        users: db.users.length,
        properties: db.properties.length,
        listings: db.listings.length,
      },
    });
  });

  app.get('/metrics', (_req, res) => {
    const db = getDb();
    res.json({
      requestsTotal: requestCount,
      uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
      activeLeases: db.leases.filter((l) => l.status === 'active').length,
      openMaintenance: db.maintenanceRequests.filter((m) => !['resolved', 'closed'].includes(m.status)).length,
    });
  });

  // Versioned REST API v1
  const v1 = express.Router();
  v1.use('/auth', authRouter);
  v1.use('/', propertiesRouter);
  v1.use('/', lifecycleRouter);
  v1.use('/', operationsRouter);
  app.use('/api/v1', v1);

  // 404 handler
  app.use((req, res) => {
    res.status(404).json({
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: `Endpoint ${req.method} ${req.originalUrl} does not exist.`,
        requestId: req.requestId,
      },
    });
  });

  app.use(errorHandler);
  return app;
}
