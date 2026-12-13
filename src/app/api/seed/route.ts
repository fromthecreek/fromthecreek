import { requireParent, privateJson } from "@/lib/auth";
import { ensureSeeded, resetFamilyData } from "@/lib/seed-data";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const viewer = await requireParent(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json().catch(() => ({}))) as { reset?: boolean };
  if (body.reset) {
    await resetFamilyData(viewer.sub);
    return privateJson({ ok: true, reset: true });
  }
  const result = await ensureSeeded(viewer.sub);
  return privateJson({ ok: true, ...result });
}
