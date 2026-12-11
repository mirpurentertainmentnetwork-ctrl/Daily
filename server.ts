import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import type { NewsArticle, NewsFeedResponse } from './src/types/news.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_SCOPES = new Set(['all', 'local', 'worldwide']);
const ALLOWED_CATEGORIES = new Set([
  'all',
  'economy',
  'technology',
  'climate',
  'sports',
  'policy',
  'culture',
]);

// Lightweight in-memory TTL caches to stay well within FreeNewsAPI rate limits (2 req/sec)
const feedCache = new Map<string, { expiresAt: number; payload: NewsFeedResponse }>();
const detailsCache = new Map<string, { expiresAt: number; detail: Partial<NewsArticle> }>();

function sanitizeId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
  return cleaned || `article-${Date.now()}`;
}

function sanitizeSafeUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 480);
    }
    return '';
  } catch {
    return '';
  }
}

function mapCategory(rawCategory?: string | string[]): NewsArticle['category'] {
  const joined = Array.isArray(rawCategory) ? rawCategory.join(' ') : rawCategory || '';
  const lower = joined.toLowerCase();
  if (lower.includes('bus') || lower.includes('econ') || lower.includes('fin') || lower.includes('market')) {
    return 'economy';
  }
  if (lower.includes('tech') || lower.includes('ai') || lower.includes('software') || lower.includes('cyber')) {
    return 'technology';
  }
  if (lower.includes('env') || lower.includes('clim') || lower.includes('sci') || lower.includes('energy')) {
    return 'climate';
  }
  if (lower.includes('sport') || lower.includes('cricket') || lower.includes('football')) {
    return 'sports';
  }
  if (lower.includes('cult') || lower.includes('ent') || lower.includes('art') || lower.includes('life')) {
    return 'culture';
  }
  return 'policy';
}

function mapPublisherName(publisher: unknown, source: unknown, sourceId?: string): string {
  if (typeof publisher === 'string' && publisher.trim()) return publisher.trim().slice(0, 90);
  if (publisher && typeof publisher === 'object' && 'name' in publisher) {
    const name = (publisher as { name?: unknown }).name;
    if (typeof name === 'string' && name.trim()) return name.trim().slice(0, 90);
  }
  if (typeof source === 'string' && source.trim()) return source.trim().slice(0, 90);
  if (source && typeof source === 'object' && 'name' in source) {
    const name = (source as { name?: unknown }).name;
    if (typeof name === 'string' && name.trim()) return name.trim().slice(0, 90);
  }
  if (sourceId && sourceId.trim()) return sourceId.trim().slice(0, 90);
  return 'Live Wire';
}

function mapAuthorName(author: unknown, creator: unknown, fallback: string): string {
  if (typeof author === 'string' && author.trim()) return author.trim().slice(0, 70);
  if (author && typeof author === 'object' && 'name' in author) {
    const name = (author as { name?: unknown }).name;
    if (typeof name === 'string' && name.trim()) return name.trim().slice(0, 70);
  }
  if (Array.isArray(creator) && typeof creator[0] === 'string' && creator[0].trim()) {
    return creator[0].trim().slice(0, 70);
  }
  return fallback;
}

interface RawFreeNewsItem {
  uuid?: string;
  id?: string;
  title?: string;
  description?: string;
  summary?: string;
  snippet?: string;
  body?: string;
  content?: string;
  text?: string;
  url?: string;
  link?: string;
  image?: string;
  image_url?: string;
  urlToImage?: string;
  published_at?: string;
  publishedAt?: string;
  pubDate?: string;
  publisher?: unknown;
  source?: unknown;
  source_id?: string;
  author?: unknown;
  authors?: unknown[];
  creator?: string[];
  topics?: string[];
  categories?: string[];
  category?: string;
  countries?: string[];
}

function mapFreeNewsArticle(
  item: RawFreeNewsItem,
  idx: number,
  scope: 'local' | 'worldwide',
  categoryHint: string,
): NewsArticle {
  const title = (item.title || 'Untitled Report').trim().slice(0, 260);
  const rawBody = (item.body || item.content || item.text || '').trim();
  const rawDesc = (item.description || item.summary || item.snippet || '').trim();
  const summary = (rawDesc || rawBody || title).slice(0, 560);
  const body = (rawBody || rawDesc || title).trim();
  const safeUrl = sanitizeSafeUrl(item.url || item.link);
  const safeImage = sanitizeSafeUrl(item.image || item.image_url || item.urlToImage);
  const sourceName = mapPublisherName(item.publisher, item.source, item.source_id);
  const authorSource = Array.isArray(item.authors) && item.authors[0] ? item.authors[0] : item.author;
  const authorName = mapAuthorName(authorSource, item.creator, sourceName);

  const uuid = typeof item.uuid === 'string' && item.uuid.trim() ? item.uuid.trim() : undefined;
  const rawId = uuid || item.id || (safeUrl ? safeUrl.replace(/^https?:\/\//, '') : `${title}-${idx}`);
  const wordCount = body ? body.split(/\s+/).length : 25;

  const detectedTopic = item.topics || item.categories || item.category || categoryHint;
  const countries = Array.isArray(item.countries) ? item.countries.map((c) => c.toLowerCase()) : [];
  const resolvedScope: 'local' | 'worldwide' =
    countries.includes('bd') ? 'local' : scope;

  return {
    id: sanitizeId(rawId),
    uuid,
    hasDetails: Boolean(rawBody && rawBody.length > 180),
    titleBn: title,
    titleEn: title,
    summaryBn: summary,
    summaryEn: summary,
    contentBn: body,
    contentEn: body,
    category: mapCategory(detectedTopic),
    scope: resolvedScope,
    source: sourceName,
    author: authorName,
    publishedAt: item.published_at || item.publishedAt || item.pubDate || new Date().toISOString(),
    readMinutes: Math.max(2, Math.min(10, Math.ceil(wordCount / 160))),
    imageUrl: safeImage,
    articleUrl: safeUrl,
    isBreaking: idx === 0,
  };
}

function extractArticlesArray(json: unknown): RawFreeNewsItem[] {
  if (!json || typeof json !== 'object') return [];
  const obj = json as Record<string, unknown>;
  if (Array.isArray(obj.data)) return obj.data as RawFreeNewsItem[];
  if (Array.isArray(obj.articles)) return obj.articles as RawFreeNewsItem[];
  if (Array.isArray(obj.news)) return obj.news as RawFreeNewsItem[];
  if (Array.isArray(obj.results)) return obj.results as RawFreeNewsItem[];
  return [];
}

async function fetchFreeNewsDetails(uuid: string, apiKey: string): Promise<Partial<NewsArticle> | null> {
  const cached = detailsCache.get(uuid);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.detail;
  }

  try {
    const endpoint = `https://api.freenewsapi.io/v1/details?uuid=${encodeURIComponent(uuid)}`;
    const resp = await fetch(endpoint, {
      headers: { 'x-api-key': apiKey },
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) return null;
    const raw = (await resp.json()) as RawFreeNewsItem & { data?: RawFreeNewsItem };
    const item = raw.data && typeof raw.data === 'object' ? raw.data : raw;

    const fullBody = (item.body || item.content || item.text || item.description || '').trim();
    const safeUrl = sanitizeSafeUrl(item.url || item.link);
    const safeImage = sanitizeSafeUrl(item.image || item.image_url || item.urlToImage);
    const sourceName = mapPublisherName(item.publisher, item.source, item.source_id);
    const authorSource = Array.isArray(item.authors) && item.authors[0] ? item.authors[0] : item.author;
    const authorName = mapAuthorName(authorSource, item.creator, sourceName);
    const wordCount = fullBody ? fullBody.split(/\s+/).length : 60;

    const detail: Partial<NewsArticle> = {
      hasDetails: true,
      titleBn: item.title?.trim() || undefined,
      titleEn: item.title?.trim() || undefined,
      summaryBn: (item.description || item.summary || fullBody.slice(0, 320)).trim() || undefined,
      summaryEn: (item.description || item.summary || fullBody.slice(0, 320)).trim() || undefined,
      contentBn: fullBody || undefined,
      contentEn: fullBody || undefined,
      articleUrl: safeUrl || undefined,
      imageUrl: safeImage || undefined,
      source: sourceName,
      author: authorName,
      readMinutes: Math.max(2, Math.min(12, Math.ceil(wordCount / 160))),
      category: mapCategory(item.topics || item.categories || item.category),
    };

    detailsCache.set(uuid, {
      expiresAt: Date.now() + 15 * 60 * 1000,
      detail,
    });
    return detail;
  } catch {
    return null;
  }
}

async function fetchFromFreeNewsApi(
  apiKey: string,
  scope: 'all' | 'local' | 'worldwide',
  category: string,
  lang: 'bn' | 'en',
  queryText: string,
): Promise<{ articles: NewsArticle[]; errorMessage?: string }> {
  const topicMap: Record<string, string> = {
    economy: 'business',
    technology: 'tech',
    climate: 'science',
    sports: 'sports',
    policy: 'politics',
    culture: 'entertainment',
  };

  const buildUrl = (opts: { includeCountry: boolean; includeLang?: string; topic?: string; inTitle?: string }) => {
    const params = new URLSearchParams();
    if (opts.includeLang) params.set('language', opts.includeLang);
    if (opts.includeCountry) params.set('country', 'bd');
    if (opts.topic) params.set('topic', opts.topic);
    if (opts.inTitle) params.set('in_title', opts.inTitle);
    return `https://api.freenewsapi.io/v1/news?${params.toString()}`;
  };

  const topic = category !== 'all' ? topicMap[category] : undefined;

  // Attempt strategy: try targeted local/lang query first, then gracefully broaden if empty
  const candidateUrls: { url: string; resolvedScope: 'local' | 'worldwide' }[] = [];

  if (scope === 'local') {
    candidateUrls.push({
      url: buildUrl({
        includeCountry: true,
        includeLang: lang === 'bn' ? 'bn' : 'en',
        topic,
        inTitle: queryText || undefined,
      }),
      resolvedScope: 'local',
    });
    candidateUrls.push({
      url: buildUrl({
        includeCountry: true,
        topic,
        inTitle: queryText || undefined,
      }),
      resolvedScope: 'local',
    });
    if (!queryText) {
      candidateUrls.push({
        url: buildUrl({
          includeCountry: false,
          includeLang: lang === 'bn' ? 'bn' : 'en',
          inTitle: 'Bangladesh',
        }),
        resolvedScope: 'local',
      });
    }
  } else {
    candidateUrls.push({
      url: buildUrl({
        includeCountry: false,
        includeLang: lang === 'bn' ? 'bn' : 'en',
        topic,
        inTitle: queryText || undefined,
      }),
      resolvedScope: 'worldwide',
    });
    if (lang === 'bn') {
      // If Bangla has limited international stories in FreeNewsAPI, fall back to English global live news
      candidateUrls.push({
        url: buildUrl({
          includeCountry: false,
          includeLang: 'en',
          topic,
          inTitle: queryText || undefined,
        }),
        resolvedScope: 'worldwide',
      });
    }
  }

  let lastError = '';
  for (const candidate of candidateUrls) {
    try {
      const resp = await fetch(candidate.url, {
        headers: { 'x-api-key': apiKey },
        signal: AbortSignal.timeout(8000),
      });

      if (!resp.ok) {
        lastError = `FreeNewsAPI returned HTTP ${resp.status}`;
        continue;
      }

      const data = await resp.json();
      const rawItems = extractArticlesArray(data);
      if (rawItems.length === 0) {
        continue;
      }

      const mapped = rawItems
        .slice(0, 12)
        .map((item, idx) => mapFreeNewsArticle(item, idx, candidate.resolvedScope, category));

      // Enrich the lead article via /v1/details so it has full text, URL, and image if available
      if (mapped[0]?.uuid && !mapped[0].hasDetails) {
        const detail = await fetchFreeNewsDetails(mapped[0].uuid, apiKey);
        if (detail) {
          mapped[0] = {
            ...mapped[0],
            ...detail,
            titleBn: detail.titleBn || mapped[0].titleBn,
            titleEn: detail.titleEn || mapped[0].titleEn,
            summaryBn: detail.summaryBn || mapped[0].summaryBn,
            summaryEn: detail.summaryEn || mapped[0].summaryEn,
            contentBn: detail.contentBn || mapped[0].contentBn,
            contentEn: detail.contentEn || mapped[0].contentEn,
            imageUrl: detail.imageUrl || mapped[0].imageUrl,
            articleUrl: detail.articleUrl || mapped[0].articleUrl,
          };
        }
      }

      return { articles: mapped };
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Network error';
    }
  }

  return { articles: [], errorMessage: lastError || 'No live articles matched this query.' };
}

async function fetchFromFallbackProviders(
  scope: 'all' | 'local' | 'worldwide',
  category: string,
  lang: 'bn' | 'en',
  queryText: string,
): Promise<{ provider: NewsFeedResponse['provider']; articles: NewsArticle[] } | null> {
  const gnewsKey = process.env.GNEWS_API_KEY?.trim();
  const newsdataKey = process.env.NEWSDATA_API_KEY?.trim();
  const newsapiKey = process.env.NEWS_API_KEY?.trim();

  if (gnewsKey) {
    try {
      const targetLang = scope === 'local' && lang === 'bn' ? 'bn' : lang;
      const countryParam = scope === 'local' ? '&country=bd' : '';
      const qParam = queryText ? `&q=${encodeURIComponent(queryText)}` : '';
      const endpoint = queryText
        ? `https://gnews.io/api/v4/search?lang=${targetLang}${countryParam}${qParam}&max=10&apikey=${encodeURIComponent(gnewsKey)}`
        : `https://gnews.io/api/v4/top-headlines?lang=${targetLang}${countryParam}&max=10&apikey=${encodeURIComponent(gnewsKey)}`;
      const resp = await fetch(endpoint, { signal: AbortSignal.timeout(7000) });
      if (resp.ok) {
        const data = await resp.json();
        const items = extractArticlesArray(data);
        if (items.length > 0) {
          return {
            provider: 'gnews',
            articles: items.map((item, idx) =>
              mapFreeNewsArticle(item, idx, scope === 'local' ? 'local' : 'worldwide', category),
            ),
          };
        }
      }
    } catch {
      // Ignore and continue
    }
  }

  if (newsdataKey) {
    try {
      const countryParam = scope === 'local' ? '&country=bd' : '';
      const qParam = queryText ? `&q=${encodeURIComponent(queryText)}` : '';
      const endpoint = `https://newsdata.io/api/1/latest?apikey=${encodeURIComponent(newsdataKey)}${countryParam}&language=${lang}${qParam}`;
      const resp = await fetch(endpoint, { signal: AbortSignal.timeout(7000) });
      if (resp.ok) {
        const data = await resp.json();
        const items = extractArticlesArray(data);
        if (items.length > 0) {
          return {
            provider: 'newsdata',
            articles: items.slice(0, 10).map((item, idx) =>
              mapFreeNewsArticle(item, idx, scope === 'local' ? 'local' : 'worldwide', category),
            ),
          };
        }
      }
    } catch {
      // Ignore and continue
    }
  }

  if (newsapiKey) {
    try {
      const q = queryText || (scope === 'local' ? 'Bangladesh OR Dhaka' : 'world');
      const endpoint = `https://newsapi.org/v2/everything?q=${encodeURIComponent(q)}&sortBy=publishedAt&pageSize=10&apiKey=${encodeURIComponent(newsapiKey)}`;
      const resp = await fetch(endpoint, { signal: AbortSignal.timeout(7000) });
      if (resp.ok) {
        const data = await resp.json();
        const items = extractArticlesArray(data);
        if (items.length > 0) {
          return {
            provider: 'newsapi',
            articles: items.map((item, idx) =>
              mapFreeNewsArticle(item, idx, scope === 'local' ? 'local' : 'worldwide', category),
            ),
          };
        }
      }
    } catch {
      // Ignore
    }
  }

  return null;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    const hasFreeNewsKey = Boolean(process.env.FREE_NEWS_API?.trim());
    res.json({ ok: true, service: 'daily-socializor', hasFreeNewsKey });
  });

  app.get('/api/news', async (req, res) => {
    const rawScope = typeof req.query.scope === 'string' ? req.query.scope : 'all';
    const rawCategory = typeof req.query.category === 'string' ? req.query.category : 'all';
    const rawLang = req.query.lang === 'en' ? 'en' : 'bn';
    const rawQuery =
      typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';

    const scope = (ALLOWED_SCOPES.has(rawScope) ? rawScope : 'all') as
      | 'all'
      | 'local'
      | 'worldwide';
    const category = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : 'all';

    const cacheKey = `${scope}:${category}:${rawLang}:${rawQuery}`;
    const cached = feedCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.payload);
      return;
    }

    const freeNewsKey = process.env.FREE_NEWS_API?.trim();

    if (freeNewsKey) {
      const result = await fetchFromFreeNewsApi(freeNewsKey, scope, category, rawLang, rawQuery);
      if (result.articles.length > 0) {
        const payload: NewsFeedResponse = {
          articles: result.articles,
          provider: 'freenewsapi',
          hasLiveKey: true,
          fetchedAt: new Date().toISOString(),
        };
        feedCache.set(cacheKey, { expiresAt: Date.now() + 2 * 60 * 1000, payload });
        res.json(payload);
        return;
      }

      const payload: NewsFeedResponse = {
        articles: [],
        provider: 'freenewsapi',
        hasLiveKey: true,
        fetchedAt: new Date().toISOString(),
        errorReason: 'upstream_error',
        errorMessage: result.errorMessage,
      };
      res.json(payload);
      return;
    }

    const fallbackLive = await fetchFromFallbackProviders(scope, category, rawLang, rawQuery);
    if (fallbackLive && fallbackLive.articles.length > 0) {
      const payload: NewsFeedResponse = {
        articles: fallbackLive.articles,
        provider: fallbackLive.provider,
        hasLiveKey: true,
        fetchedAt: new Date().toISOString(),
      };
      feedCache.set(cacheKey, { expiresAt: Date.now() + 2 * 60 * 1000, payload });
      res.json(payload);
      return;
    }

    // No fake/demo news: strictly return empty list with missing_key notice
    const emptyPayload: NewsFeedResponse = {
      articles: [],
      provider: 'none',
      hasLiveKey: false,
      fetchedAt: new Date().toISOString(),
      errorReason: 'missing_key',
    };
    res.json(emptyPayload);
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

  app.get('/api/breaking', async (_req, res) => {
    const freeNewsKey = process.env.FREE_NEWS_API?.trim();
    if (!freeNewsKey) {
      res.json({ stories: [], checkedAt: new Date().toISOString() });
      return;
    }
    const cached = feedCache.get('all:all:bn:') || feedCache.get('all:all:en:');
    if (cached && cached.expiresAt > Date.now() && cached.payload.articles.length > 0) {
      res.json({
        stories: cached.payload.articles.slice(0, 2),
        checkedAt: new Date().toISOString(),
      });
      return;
    }
    const result = await fetchFromFreeNewsApi(freeNewsKey, 'all', 'all', 'en', '');
    res.json({
      stories: result.articles.slice(0, 2),
      checkedAt: new Date().toISOString(),
    });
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
