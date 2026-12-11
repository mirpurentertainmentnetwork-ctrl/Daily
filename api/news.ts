import { getNewsFeed } from './_lib/newsService';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const payload = await getNewsFeed({
    scope: url.searchParams.get('scope'),
    category: url.searchParams.get('category'),
    lang: url.searchParams.get('lang'),
    q: url.searchParams.get('q'),
  });

  return Response.json(payload, {
    headers: {
      'Cache-Control': 's-maxage=60, stale-while-revalidate=120',
    },
  });
}
