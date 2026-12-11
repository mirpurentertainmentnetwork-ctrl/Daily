import { fetchFreeNewsDetails } from '../_lib/newsService.js';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const rawUuid = url.searchParams.get('uuid') || '';
    const uuid = rawUuid.trim().slice(0, 128);

    if (!uuid || !/^[a-zA-Z0-9_-]+$/.test(uuid)) {
      return Response.json({ error: 'Invalid article uuid' }, { status: 400 });
    }

    const freeNewsKey = process.env.FREE_NEWS_API?.trim();
    if (!freeNewsKey) {
      return Response.json({ error: 'FREE_NEWS_API key not configured' }, { status: 503 });
    }

    const detail = await fetchFreeNewsDetails(uuid, freeNewsKey);
    if (!detail) {
      return Response.json({ error: 'Article details unavailable' }, { status: 404 });
    }

    return Response.json(
      { detail },
      {
        headers: {
          'Cache-Control': 's-maxage=300, stale-while-revalidate=600',
        },
      },
    );
  } catch {
    return Response.json({ error: 'Failed to load article details' }, { status: 500 });
  }
}
