import type { NewsArticle, NewsFeedResponse } from '../../src/types/news.js';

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

const feedCache = new Map<string, { expiresAt: number; payload: NewsFeedResponse }>();
const detailsCache = new Map<string, { expiresAt: number; detail: Partial<NewsArticle> }>();

const NON_BD_PUBLISHERS = [
  'vietnam.vn',
  'anandabazar',
  'eisamay',
  'sangbadpratidin',
  'zee24ghanta',
  'aajkaal',
  'hindustantimes',
  'ndtv',
  'timesofindia',
];

const BD_PUBLISHER_HINTS = [
  'bdnews24',
  'prothomalo',
  'prothom alo',
  'thedailystar',
  'daily star',
  'দ্য ডেইলি স্টার',
  'প্রথম আলো',
  'যুগান্তর',
  'jugantor',
  'ইত্তেফাক',
  'ittefaq',
  'সমকাল',
  'samakal',
  'কালের কণ্ঠ',
  'kalerkantho',
  'banglatribune',
  'bangla tribune',
  'dhakatribune',
  'dhaka tribune',
  'tbsnews',
  'business standard',
  'somoynews',
  'somoy',
  'jamuna',
  'channel24',
  'channel i',
  'sylhet',
  'সিলেট',
  'ঢাকা',
  'dhaka',
  'bangladesh',
  'বাংলাদেশ',
  'bssnews',
  'unb',
  'risingbd',
  'jagonews24',
  'bd24live',
  'kalbela',
  'কালবেলা',
  'বণিক বার্তা',
  'bonikbarta',
  'manabzamin',
  'মানবজমিন',
  'inqilab',
  'naya diganta',
  'নয়া দিগন্ত',
  'amadershomoy',
  'protidiner',
  'deshrupantor',
  'দেশ রূপান্তর',
  'sarabangla',
  'সারাবাংলা',
  'barta24',
  'bartabazar',
  'dailystar',
  'thefinancialexpress',
  'financial express',
  'newagebd',
  'observerbd',
];

const BD_CONTENT_KEYWORDS = [
  'bangladesh',
  'dhaka',
  'chattogram',
  'chittagong',
  'sylhet',
  'rajshahi',
  'khulna',
  'barishal',
  'rangpur',
  'mymensingh',
  'comilla',
  'cumilla',
  'padma',
  'bangla',
  'বাংলাদেশ',
  'ঢাকা',
  'চট্টগ্রাম',
  'সিলেট',
  'রাজশাহী',
  'খুলনা',
  'বরিশাল',
  'রংপুর',
  'ময়মনসিংহ',
  'কুমিল্লা',
  'পদ্মা',
  'যমুনা',
  'বিএনপি',
  'জামায়াত',
  'অন্তর্বর্তী',
  'জাতীয় সংসদ',
  'বিজিবি',
  'বিপিএল',
  'বিসিবি',
  'মিরপুর',
];

function isBangladeshiStory(article: NewsArticle): boolean {
  const pubLower = article.source.toLowerCase();
  if (NON_BD_PUBLISHERS.some((bad) => pubLower.includes(bad))) {
    return false;
  }
  if (BD_PUBLISHER_HINTS.some((hint) => pubLower.includes(hint))) {
    return true;
  }
  const urlLower = article.articleUrl.toLowerCase();
  if (urlLower.includes('.bd/') || urlLower.endsWith('.bd')) {
    return true;
  }
  const textLower = `${article.titleBn} ${article.summaryBn}`.toLowerCase();
  return BD_CONTENT_KEYWORDS.some((kw) => textLower.includes(kw));
}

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
  if (
    lower.includes('bus') ||
    lower.includes('econ') ||
    lower.includes('fin') ||
    lower.includes('market')
  ) {
    return 'economy';
  }
  if (
    lower.includes('tech') ||
    lower.includes('ai') ||
    lower.includes('software') ||
    lower.includes('cyber') ||
    lower.includes('gadget')
  ) {
    return 'technology';
  }
  if (
    lower.includes('env') ||
    lower.includes('clim') ||
    lower.includes('sci') ||
    lower.includes('energy')
  ) {
    return 'climate';
  }
  if (
    lower.includes('sport') ||
    lower.includes('cricket') ||
    lower.includes('football') ||
    lower.includes('soccer')
  ) {
    return 'sports';
  }
  if (
    lower.includes('cult') ||
    lower.includes('ent') ||
    lower.includes('art') ||
    lower.includes('life') ||
    lower.includes('movie') ||
    lower.includes('music')
  ) {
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
  const authorSource =
    Array.isArray(item.authors) && item.authors[0] ? item.authors[0] : item.author;
  const authorName = mapAuthorName(authorSource, item.creator, sourceName);

  const uuid = typeof item.uuid === 'string' && item.uuid.trim() ? item.uuid.trim() : undefined;
  const rawId =
    uuid || item.id || (safeUrl ? safeUrl.replace(/^https?:\/\//, '') : `${title}-${idx}`);
  const wordCount = body ? body.split(/\s+/).length : 25;

  const detectedTopic = item.topics || item.categories || item.category || categoryHint;
  const countries = Array.isArray(item.countries)
    ? item.countries.map((c) => c.toLowerCase())
    : [];
  const resolvedScope: 'local' | 'worldwide' = countries.includes('bd') ? 'local' : scope;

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

export async function fetchFreeNewsDetails(
  uuid: string,
  apiKey: string,
): Promise<Partial<NewsArticle> | null> {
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
    const authorSource =
      Array.isArray(item.authors) && item.authors[0] ? item.authors[0] : item.author;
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
  // FreeNewsAPI /v1/news filters by `topic` (business, tech, science, sports, politics, entertainment)
  const topicMap: Record<string, string[]> = {
    economy: ['business'],
    technology: ['technology', 'tech', 'science'],
    climate: ['science', 'environment'],
    sports: ['sports'],
    policy: ['politics'],
    culture: ['entertainment'],
  };

  const buildUrl = (opts: {
    country?: string;
    includeLang?: string;
    topicValue?: string;
    inTitle?: string;
  }) => {
    const params = new URLSearchParams();
    params.set('order_by', 'recent');
    if (opts.includeLang) params.set('language', opts.includeLang);
    if (opts.country) params.set('country', opts.country);
    if (opts.topicValue) params.set('topic', opts.topicValue);
    if (opts.inTitle) params.set('in_title', opts.inTitle);
    return `https://api.freenewsapi.io/v1/news?${params.toString()}`;
  };

  const catCandidates = category !== 'all' ? topicMap[category] || [category] : [undefined];
  const candidateUrls: {
    url: string;
    resolvedScope: 'local' | 'worldwide';
    strictLocal?: boolean;
  }[] = [];

  for (const catVal of catCandidates) {
    if (scope === 'local') {
      if (lang === 'en') {
        candidateUrls.push({
          url: buildUrl({
            country: 'bd',
            includeLang: 'en',
            topicValue: catVal,
            inTitle: queryText || undefined,
          }),
          resolvedScope: 'local',
          strictLocal: true,
        });
        candidateUrls.push({
          url: buildUrl({
            includeLang: 'en',
            topicValue: catVal,
            inTitle: queryText || 'Bangladesh',
          }),
          resolvedScope: 'local',
          strictLocal: true,
        });
      }
      candidateUrls.push({
        url: buildUrl({
          country: 'bd',
          includeLang: lang,
          topicValue: catVal,
          inTitle: queryText || undefined,
        }),
        resolvedScope: 'local',
        strictLocal: true,
      });
      candidateUrls.push({
        url: buildUrl({
          country: 'bd',
          topicValue: catVal,
          inTitle: queryText || undefined,
        }),
        resolvedScope: 'local',
        strictLocal: true,
      });
    } else if (scope === 'worldwide') {
      if (lang === 'bn') {
        candidateUrls.push({
          url: buildUrl({
            includeLang: 'bn',
            topicValue: catVal,
            inTitle: queryText || undefined,
          }),
          resolvedScope: 'worldwide',
        });
      }
      candidateUrls.push({
        url: buildUrl({
          country: 'us',
          includeLang: 'en',
          topicValue: catVal,
          inTitle: queryText || undefined,
        }),
        resolvedScope: 'worldwide',
      });
      candidateUrls.push({
        url: buildUrl({
          includeLang: 'en',
          topicValue: catVal,
          inTitle: queryText || undefined,
        }),
        resolvedScope: 'worldwide',
      });
    } else {
      candidateUrls.push({
        url: buildUrl({
          includeLang: lang,
          topicValue: catVal,
          inTitle: queryText || undefined,
        }),
        resolvedScope: lang === 'bn' ? 'local' : 'worldwide',
      });
      if (lang === 'bn') {
        candidateUrls.push({
          url: buildUrl({
            includeLang: 'en',
            topicValue: catVal,
            inTitle: queryText || undefined,
          }),
          resolvedScope: 'worldwide',
        });
      }
    }
  }

  let lastError = '';
  for (const candidate of candidateUrls) {
    try {
      let resp = await fetch(candidate.url, {
        headers: { 'x-api-key': apiKey },
        signal: AbortSignal.timeout(8000),
      });

      if (resp.status === 429) {
        await new Promise((r) => setTimeout(r, 650));
        resp = await fetch(candidate.url, {
          headers: { 'x-api-key': apiKey },
          signal: AbortSignal.timeout(8000),
        });
      }

      if (!resp.ok) {
        lastError = `FreeNewsAPI returned HTTP ${resp.status}`;
        continue;
      }

      const data = await resp.json();
      const rawItems = extractArticlesArray(data);
      if (rawItems.length === 0) {
        continue;
      }

      let mapped = rawItems
        .map((item, idx) => mapFreeNewsArticle(item, idx, candidate.resolvedScope, category))
        .sort(
          (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
        );

      // Filter out non-Bangladeshi foreign sites when Bangladesh (local) is selected
      if (candidate.strictLocal) {
        const bdOnly = mapped.filter((art) => isBangladeshiStory(art));
        if (bdOnly.length > 0) {
          mapped = bdOnly;
        } else {
          // If none of the returned batch were actually Bangladeshi, keep trying next candidate
          const nonForeign = mapped.filter(
            (art) => !NON_BD_PUBLISHERS.some((bad) => art.source.toLowerCase().includes(bad)),
          );
          if (nonForeign.length === 0) continue;
          mapped = nonForeign;
        }
      }

      // Filter out Bangladesh-local-only publishers when Worldwide is selected in Bangla
      if (scope === 'worldwide' && lang === 'bn') {
        const globalOnly = mapped.filter((art) => !isBangladeshiStory(art));
        if (globalOnly.length > 0) {
          mapped = globalOnly;
        } else {
          // Try next candidate (global English wires)
          continue;
        }
      }

      mapped = mapped.slice(0, 14).map((art, idx) => ({
        ...art,
        isBreaking: idx === 0,
      }));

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
      // Continue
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
      // Continue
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
      // Continue
    }
  }

  return null;
}

export async function getNewsFeed(params: {
  scope?: string | null;
  category?: string | null;
  lang?: string | null;
  q?: string | null;
  forceRefresh?: boolean;
}): Promise<NewsFeedResponse> {
  const rawScope = typeof params.scope === 'string' ? params.scope : 'all';
  const rawCategory = typeof params.category === 'string' ? params.category : 'all';
  const rawLang = params.lang === 'en' ? 'en' : 'bn';
  const rawQuery = typeof params.q === 'string' ? params.q.trim().slice(0, 80) : '';

  const scope = (ALLOWED_SCOPES.has(rawScope) ? rawScope : 'all') as
    | 'all'
    | 'local'
    | 'worldwide';
  const category = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : 'all';

  const cacheKey = `${scope}:${category}:${rawLang}:${rawQuery}`;
  if (!params.forceRefresh) {
    const cached = feedCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.payload;
    }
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
      // Short 15s cache so live updates arrive rapidly without violating FreeNewsAPI rate limits
      feedCache.set(cacheKey, { expiresAt: Date.now() + 15 * 1000, payload });
      return payload;
    }

    return {
      articles: [],
      provider: 'freenewsapi',
      hasLiveKey: true,
      fetchedAt: new Date().toISOString(),
      errorReason: 'upstream_error',
      errorMessage: result.errorMessage,
    };
  }

  const fallbackLive = await fetchFromFallbackProviders(scope, category, rawLang, rawQuery);
  if (fallbackLive && fallbackLive.articles.length > 0) {
    const payload: NewsFeedResponse = {
      articles: fallbackLive.articles,
      provider: fallbackLive.provider,
      hasLiveKey: true,
      fetchedAt: new Date().toISOString(),
    };
    feedCache.set(cacheKey, { expiresAt: Date.now() + 15 * 1000, payload });
    return payload;
  }

  return {
    articles: [],
    provider: 'none',
    hasLiveKey: false,
    fetchedAt: new Date().toISOString(),
    errorReason: 'missing_key',
  };
}

export async function getBreakingStories(
  lang: 'bn' | 'en' = 'bn',
): Promise<{ stories: NewsArticle[]; checkedAt: string }> {
  const freeNewsKey = process.env.FREE_NEWS_API?.trim();
  if (!freeNewsKey) {
    return { stories: [], checkedAt: new Date().toISOString() };
  }
  const result = await fetchFromFreeNewsApi(freeNewsKey, 'all', 'all', lang, '');
  return {
    stories: result.articles.slice(0, 3),
    checkedAt: new Date().toISOString(),
  };
}
