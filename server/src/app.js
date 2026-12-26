import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { rootDir } from './config.js';
import { requireAuth } from './auth.js';
import authRoutes from './routes/auth.js';
import listRoutes from './routes/lists.js';
import inviteRoutes from './routes/invites.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1); // hosts such as Render sit behind one proxy
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { 'img-src': ["'self'", 'data:', 'blob:'], 'upgrade-insecure-requests': null },
      },
    })
  );
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (req, res) => {
    const ok = mongoose.connection.readyState === 1;
    res.status(ok ? 200 : 503).json({ ok });
  });
  app.use('/api/auth', authRoutes);
  app.use('/api/invites', inviteRoutes);
  app.use('/api/lists', requireAuth, listRoutes);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  // In production this same server also serves the built React app.
  const dist = path.join(rootDir, 'client/dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get('/{*path}', (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use((error, req, res, next) => {
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'That file is too large.' });
    if (error.status && error.status < 500) return res.status(error.status).json({ error: error.message });
    console.error(error);
    res.status(500).json({ error: 'Something went wrong on the server. Try again.' });
  });

  return app;
}
