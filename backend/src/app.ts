import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import type { Env } from './config/env';
import { authenticate } from './middleware/auth';
import { errorHandler, requireCsrfHeader } from './middleware/http';
import { authRoutes, userRoutes } from './routes/auth';
import { caseRoutes } from './routes/cases';
import { clientRoutes } from './routes/clients';
import { dashboardRoutes } from './routes/dashboard';
import { documentRoutes } from './routes/documents';
import { eventRoutes } from './routes/events';
import { timeRoutes } from './routes/time';

export function createApp(env: Env) {
  const app = express();
  app.set('trust proxy', 'loopback, uniquelocal');
  app.use(helmet());
  app.use(cors({ origin: env.corsOrigin, credentials: true }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    const up = mongoose.connection.readyState === 1;
    res.status(up ? 200 : 503).json({ status: up ? 'ok' : 'degraded' });
  });

  app.use('/api', requireCsrfHeader);
  app.use('/api/auth', authRoutes(env));
  const auth = authenticate(env);
  app.use('/api/users', auth, userRoutes());
  app.use('/api/clients', auth, clientRoutes());
  app.use('/api/cases', auth, caseRoutes(env));
  app.use('/api/events', auth, eventRoutes());
  app.use('/api/documents', auth, documentRoutes(env));
  app.use('/api/time-entries', auth, timeRoutes());
  app.use('/api/dashboard', auth, dashboardRoutes());

  app.use('/api', (_req, res) => { res.status(404).json({ error: 'Route not found' }); });
  app.use(errorHandler);
  return app;
}
