import { getBreakingStories } from './_lib/newsService';

export async function GET() {
  const result = await getBreakingStories();
  return Response.json(result, {
    headers: {
      'Cache-Control': 's-maxage=30, stale-while-revalidate=60',
    },
  });
}
