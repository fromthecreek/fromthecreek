import { requireParent, privateJson } from "@/lib/auth";
import { sql } from "@/lib/db";
import type { Player } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await requireParent(request);
  if (viewer instanceof Response) return viewer;
  const players = await sql<Player>(
    `select * from players where owner_sub = $1 order by name`,
    [viewer.sub],
  );
  return privateJson(players);
}

export async function POST(request: Request) {
  const viewer = await requireParent(request);
  if (viewer instanceof Response) return viewer;
  const body = (await request.json()) as {
    name?: string;
    age?: number;
    team?: string;
    position?: string;
    jersey_number?: number;
    goals?: string[];
  };
  if (!body.name?.trim()) {
    return privateJson({ error: "Name is required" }, 400);
  }
  const goals = (body.goals || []).map((g) => g.trim()).filter(Boolean).slice(0, 3);
  const rows = await sql<Player>(
    `insert into players (owner_sub, name, age, team, position, jersey_number, goals)
     values ($1,$2,$3,$4,$5,$6,$7) returning *`,
    [
      viewer.sub,
      body.name.trim(),
      body.age ?? null,
      body.team?.trim() || null,
      body.position?.trim() || null,
      body.jersey_number ?? null,
      goals,
    ],
  );
  return privateJson(rows[0], 201);
}
