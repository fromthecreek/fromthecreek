import { requireParent, privateJson } from "@/lib/auth";
import { sql } from "@/lib/db";
import { personalBests } from "@/lib/badges";
import { ensureSeeded } from "@/lib/seed-data";
import type { Badge, Game, Player, PracticePlan, SkillTest } from "@/lib/types";

export const dynamic = "force-dynamic";

function parseJson<T>(v: unknown): T {
  return typeof v === "string" ? (JSON.parse(v) as T) : (v as T);
}

export async function GET(request: Request) {
  const viewer = await requireParent(request);
  if (viewer instanceof Response) return viewer;
  await ensureSeeded(viewer.sub);

  const players = await sql<Player>(
    `select * from players where owner_sub = $1 order by name`,
    [viewer.sub],
  );

  const cards = [];
  for (const player of players) {
    const games = await sql<Game>(
      `select * from games where player_id = $1 order by played_on desc limit 3`,
      [player.id],
    );
    const tests = await sql<SkillTest>(
      `select * from skill_tests where player_id = $1 order by tested_on`,
      [player.id],
    );
    const badges = await sql<Badge>(
      `select * from badges where player_id = $1 order by earned_at desc limit 4`,
      [player.id],
    );
    const plans = await sql<PracticePlan>(
      `select * from practice_plans where player_id = $1 order by created_at desc limit 1`,
      [player.id],
    );
    const plan = plans[0]
      ? {
          ...plans[0],
          warm_up: parseJson(plans[0].warm_up),
          drills: parseJson(plans[0].drills),
          finisher: parseJson(plans[0].finisher),
        }
      : null;

    cards.push({
      player,
      recentGames: games,
      personalBests: personalBests(tests),
      badges,
      practicePlan: plan,
    });
  }

  return privateJson({
    viewer: { name: viewer.name, email: viewer.email },
    cards,
  });
}
