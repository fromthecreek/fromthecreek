import { requireParent, privateJson } from "@/lib/auth";
import { sql } from "@/lib/db";
import { generatePracticePlan } from "@/lib/practice";
import type { Game, PracticePlan, SkillTest } from "@/lib/types";

export const dynamic = "force-dynamic";

function parsePlan(row: PracticePlan): PracticePlan {
  const parse = <T>(v: unknown): T =>
    typeof v === "string" ? (JSON.parse(v) as T) : (v as T);
  return {
    ...row,
    warm_up: parse(row.warm_up),
    drills: parse(row.drills),
    finisher: parse(row.finisher),
  };
}

export async function GET(request: Request) {
  const viewer = await requireParent(request);
  if (viewer instanceof Response) return viewer;
  const playerId = new URL(request.url).searchParams.get("playerId");
  if (!playerId) return privateJson({ error: "playerId required" }, 400);
  const rows = await sql<PracticePlan>(
    `select * from practice_plans where player_id = $1 and owner_sub = $2 order by week_start desc, created_at desc limit 5`,
    [playerId, viewer.sub],
  );
  return privateJson(rows.map(parsePlan));
}

export async function POST(request: Request) {
  const viewer = await requireParent(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json()) as { player_id?: string };
  if (!body.player_id) return privateJson({ error: "player_id required" }, 400);

  const player = await sql<{ name: string }>(
    `select name from players where id = $1 and owner_sub = $2`,
    [body.player_id, viewer.sub],
  );
  if (!player[0]) return privateJson({ error: "Player not found" }, 404);

  const tests = await sql<SkillTest>(
    `select * from skill_tests where player_id = $1 and owner_sub = $2 order by tested_on`,
    [body.player_id, viewer.sub],
  );
  const games = await sql<Game>(
    `select * from games where player_id = $1 and owner_sub = $2 order by played_on desc limit 5`,
    [body.player_id, viewer.sub],
  );

  const plan = generatePracticePlan({
    playerName: player[0].name,
    tests,
    games,
  });

  const rows = await sql<PracticePlan>(
    `insert into practice_plans (owner_sub, player_id, week_start, title, duration_min, warm_up, drills, finisher, focus_skills)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning *`,
    [
      viewer.sub,
      body.player_id,
      plan.week_start,
      plan.title,
      plan.duration_min,
      JSON.stringify(plan.warm_up),
      JSON.stringify(plan.drills),
      JSON.stringify(plan.finisher),
      plan.focus_skills,
    ],
  );
  return privateJson(parsePlan(rows[0]), 201);
}
