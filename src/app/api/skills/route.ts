import { requireParent, privateJson } from "@/lib/auth";
import { sql } from "@/lib/db";
import { syncBadges, personalBests } from "@/lib/badges";
import type { Badge, SkillTest } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await requireParent(request);
  if (viewer instanceof Response) return viewer;
  const playerId = new URL(request.url).searchParams.get("playerId");
  if (!playerId) return privateJson({ error: "playerId required" }, 400);
  const tests = await sql<SkillTest>(
    `select * from skill_tests where player_id = $1 and owner_sub = $2 order by tested_on asc`,
    [playerId, viewer.sub],
  );
  const badges = await sql<Badge>(
    `select * from badges where player_id = $1 and owner_sub = $2 order by earned_at desc`,
    [playerId, viewer.sub],
  );
  return privateJson({ tests, badges, personalBests: personalBests(tests) });
}

export async function POST(request: Request) {
  const viewer = await requireParent(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json()) as Partial<SkillTest> & { player_id?: string };
  if (!body.player_id) return privateJson({ error: "player_id required" }, 400);
  const owned = await sql(
    `select id from players where id = $1 and owner_sub = $2`,
    [body.player_id, viewer.sub],
  );
  if (!owned[0]) return privateJson({ error: "Player not found" }, 404);

  const rows = await sql<SkillTest>(
    `insert into skill_tests (
      owner_sub, player_id, tested_on, juggling_left, juggling_right, cone_dribble_sec,
      wall_pass_left, wall_pass_right, shooting_hits, sprint_sec, notes
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning *`,
    [
      viewer.sub,
      body.player_id,
      body.tested_on || new Date().toISOString().slice(0, 10),
      body.juggling_left ?? null,
      body.juggling_right ?? null,
      body.cone_dribble_sec ?? null,
      body.wall_pass_left ?? null,
      body.wall_pass_right ?? null,
      body.shooting_hits ?? null,
      body.sprint_sec ?? null,
      body.notes ?? null,
    ],
  );
  await syncBadges(viewer.sub, body.player_id);
  const badges = await sql<Badge>(
    `select * from badges where player_id = $1 and owner_sub = $2 order by earned_at desc`,
    [body.player_id, viewer.sub],
  );
  return privateJson({ test: rows[0], badges }, 201);
}
