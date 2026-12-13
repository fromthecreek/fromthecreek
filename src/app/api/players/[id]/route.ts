import { requireParent, privateJson } from "@/lib/auth";
import { sql } from "@/lib/db";
import type { Player } from "@/lib/types";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const viewer = await requireParent(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await ctx.params;
  const rows = await sql<Player>(
    `select * from players where id = $1 and owner_sub = $2`,
    [id, viewer.sub],
  );
  if (!rows[0]) return privateJson({ error: "Not found" }, 404);
  return privateJson(rows[0]);
}

export async function PATCH(request: Request, ctx: Ctx) {
  const viewer = await requireParent(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await ctx.params;
  const body = (await request.json()) as Partial<{
    name: string;
    age: number | null;
    team: string | null;
    position: string | null;
    jersey_number: number | null;
    goals: string[];
    photo_media_id: string | null;
  }>;
  const existing = await sql<Player>(
    `select * from players where id = $1 and owner_sub = $2`,
    [id, viewer.sub],
  );
  if (!existing[0]) return privateJson({ error: "Not found" }, 404);
  const p = existing[0];
  const goals = body.goals
    ? body.goals.map((g) => g.trim()).filter(Boolean).slice(0, 3)
    : p.goals;
  const rows = await sql<Player>(
    `update players set
      name = $3,
      age = $4,
      team = $5,
      position = $6,
      jersey_number = $7,
      goals = $8,
      photo_media_id = coalesce($9, photo_media_id),
      updated_at = now()
     where id = $1 and owner_sub = $2
     returning *`,
    [
      id,
      viewer.sub,
      body.name?.trim() || p.name,
      body.age === undefined ? p.age : body.age,
      body.team === undefined ? p.team : body.team,
      body.position === undefined ? p.position : body.position,
      body.jersey_number === undefined ? p.jersey_number : body.jersey_number,
      goals,
      body.photo_media_id ?? null,
    ],
  );
  return privateJson(rows[0]);
}

export async function DELETE(request: Request, ctx: Ctx) {
  const viewer = await requireParent(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await ctx.params;
  await sql(`delete from players where id = $1 and owner_sub = $2`, [id, viewer.sub]);
  return privateJson({ ok: true });
}
