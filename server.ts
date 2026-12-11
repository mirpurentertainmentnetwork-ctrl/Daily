import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  fetchFreeNewsDetails,
  getBreakingStories,
  getNewsFeed,
} from './api/_lib/newsService.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    const hasFreeNewsKey = Boolean(process.env.FREE_NEWS_API?.trim());
    res.json({ ok: true, service: 'daily-socializor', hasFreeNewsKey });
  });

  app.get('/api/news', async (req, res) => {
    const payload = await getNewsFeed({
      scope: typeof req.query.scope === 'string' ? req.query.scope : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      lang: typeof req.query.lang === 'string' ? req.query.lang : undefined,
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      forceRefresh: req.query.refresh === '1',
    });
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.json(payload);
  });

  app.get('/api/news/details', async (req, res) => {
    const uuid = typeof req.query.uuid === 'string' ? req.query.uuid.trim().slice(0, 128) : '';
    if (!uuid || !/^[a-zA-Z0-9_-]+$/.test(uuid)) {
      res.status(400).json({ error: 'Invalid article uuid' });
      return;
    }
    const freeNewsKey = process.env.FREE_NEWS_API?.trim();
    if (!freeNewsKey) {
      res.status(503).json({ error: 'FREE_NEWS_API key not configured' });
      return;
    }
    const detail = await fetchFreeNewsDetails(uuid, freeNewsKey);
    if (!detail) {
      res.status(404).json({ error: 'Article details unavailable' });
      return;
    }
    res.json({ detail });
  });

  app.get('/api/breaking', async (req, res) => {
    const lang = req.query.lang === 'en' ? 'en' : 'bn';
    const result = await getBreakingStories(lang);
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.json(result);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Daily Socializor server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Daily Socializor server:', err);
  process.exit(1);
});
