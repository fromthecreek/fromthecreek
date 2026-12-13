import { requireParent, privateJson } from "@/lib/auth";
import { sql } from "@/lib/db";
import type { Game } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await requireParent(request);
  if (viewer instanceof Response) return viewer;
  const url = new URL(request.url);
  const playerId = url.searchParams.get("playerId");
  if (!playerId) return privateJson({ error: "playerId required" }, 400);
  const games = await sql<Game>(
    `select * from games where player_id = $1 and owner_sub = $2 order by played_on desc, created_at desc`,
    [playerId, viewer.sub],
  );
  return privateJson(games);
}

export async function POST(request: Request) {
  const viewer = await requireParent(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json()) as {
    player_id?: string;
    played_on?: string;
    opponent?: string;
    result?: "W" | "L" | "D";
    minutes?: number;
    position?: string;
    goals?: number;
    assists?: number;
    shots?: number;
    saves?: number;
    went_well?: string;
    work_on?: string;
  };
  if (!body.player_id || !body.played_on || !body.opponent?.trim() || !body.result) {
    return privateJson({ error: "player_id, played_on, opponent, result required" }, 400);
  }
  if (!["W", "L", "D"].includes(body.result)) {
    return privateJson({ error: "result must be W, L, or D" }, 400);
  }
  const owned = await sql(
    `select id from players where id = $1 and owner_sub = $2`,
    [body.player_id, viewer.sub],
  );
  if (!owned[0]) return privateJson({ error: "Player not found" }, 404);

  const rows = await sql<Game>(
    `insert into games (
      owner_sub, player_id, played_on, opponent, result, minutes, position,
      goals, assists, shots, saves, went_well, work_on
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) returning *`,
    [
      viewer.sub,
      body.player_id,
      body.played_on,
      body.opponent.trim(),
      body.result,
      Math.max(0, Number(body.minutes) || 0),
      body.position?.trim() || null,
      Math.max(0, Number(body.goals) || 0),
      Math.max(0, Number(body.assists) || 0),
      Math.max(0, Number(body.shots) || 0),
      Math.max(0, Number(body.saves) || 0),
      body.went_well?.trim() || null,
      body.work_on?.trim() || null,
    ],
  );
  return privateJson(rows[0], 201);
}
