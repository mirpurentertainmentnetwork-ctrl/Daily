export function GET() {
  const hasFreeNewsKey = Boolean(process.env.FREE_NEWS_API?.trim());
  return Response.json({
    ok: true,
    service: 'daily-socializor',
    hasFreeNewsKey,
  });
}
