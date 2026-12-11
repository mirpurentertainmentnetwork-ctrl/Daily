import { getBreakingStories } from './_lib/newsService.js';

export async function GET() {
  try {
    const result = await getBreakingStories();
    return Response.json(result, {
      headers: {
        'Cache-Control': 's-maxage=30, stale-while-revalidate=60',
      },
    });
  } catch {
    return Response.json({ stories: [], checkedAt: new Date().toISOString() });
  }
}
