// Readiness-проба Kubernetes: отвечает, когда next start поднялся. LiveKit не трогает.
export const dynamic = 'force-dynamic';

export function GET(): Response {
  return Response.json({ ok: true });
}
