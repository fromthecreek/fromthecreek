import { requireParent, privateJson } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed-data";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await requireParent(request);
  if (viewer instanceof Response) return viewer;
  const seed = await ensureSeeded(viewer.sub);
  return privateJson({
    name: viewer.name,
    email: viewer.email,
    seeded: seed.seeded,
    mode: "parent",
  });
}
