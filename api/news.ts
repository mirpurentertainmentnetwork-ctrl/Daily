import { getNewsFeed } from './_lib/newsService.js';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const payload = await getNewsFeed({
      scope: url.searchParams.get('scope'),
      category: url.searchParams.get('category'),
      lang: url.searchParams.get('lang'),
      q: url.searchParams.get('q'),
      forceRefresh: url.searchParams.get('refresh') === '1',
    });

    return Response.json(payload, {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch (err) {
    return Response.json(
      {
        articles: [],
        provider: 'none',
        hasLiveKey: Boolean(process.env.FREE_NEWS_API?.trim()),
        fetchedAt: new Date().toISOString(),
        errorReason: 'upstream_error',
        errorMessage: err instanceof Error ? err.message : 'Server error',
      },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
