import { sql } from "./db";
import { syncBadges } from "./badges";
import { generatePracticePlan } from "./practice";
import type { Game, SkillTest } from "./types";

const DEMO_OWNER_HINT = "demo";

export async function ensureSeeded(ownerSub: string): Promise<{ seeded: boolean }> {
  const players = await sql<{ c: string }>(
    `select count(*)::text as c from players where owner_sub = $1`,
    [ownerSub],
  );
  if (Number(players[0]?.c ?? 0) > 0) {
    return { seeded: false };
  }

  const kids = [
    {
      name: "Maya",
      age: 10,
      team: "Creek FC Blue",
      position: "Midfield",
      jersey: 7,
      goals: ["Keep both feet strong", "Shoot more in games", "Be a great teammate"],
    },
    {
      name: "Leo",
      age: 9,
      team: "Creek FC Blue",
      position: "Forward",
      jersey: 9,
      goals: ["First touch under pressure", "Win more 1v1s", "Celebrate teammates"],
    },
  ];

  const ids: string[] = [];
  for (const kid of kids) {
    const row = await sql<{ id: string }>(
      `insert into players (owner_sub, name, age, team, position, jersey_number, goals)
       values ($1,$2,$3,$4,$5,$6,$7) returning id`,
      [ownerSub, kid.name, kid.age, kid.team, kid.position, kid.jersey, kid.goals],
    );
    ids.push(row[0].id);
  }
  const [maya, leo] = ids;

  const games = [
    [maya, "2026-02-28", "River Rovers", "W", 45, "Midfield", 1, 2, 4, 0, "Great switch passes", "Shoot earlier"],
    [maya, "2026-03-07", "Hilltop United", "D", 40, "Midfield", 0, 1, 2, 0, "Won midfield battles", "First touch when tired"],
    [maya, "2026-03-14", "Bay City", "W", 50, "Wing", 2, 1, 5, 0, "Two goals!", "Track back faster"],
    [leo, "2026-02-28", "River Rovers", "W", 35, "Forward", 2, 0, 6, 0, "Brave runs", "Hold the ball a beat"],
    [leo, "2026-03-07", "Hilltop United", "L", 40, "Forward", 0, 1, 3, 0, "Good assist", "Finish calmer"],
    [leo, "2026-03-14", "Bay City", "W", 45, "Forward", 1, 1, 4, 0, "Smart layover", "1v1 to the endline"],
  ] as const;

  for (const g of games) {
    await sql(
      `insert into games (owner_sub, player_id, played_on, opponent, result, minutes, position, goals, assists, shots, saves, went_well, work_on)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [ownerSub, ...g],
    );
  }

  const skills = [
    [maya, "2026-02-20", 8, 6, 14.2, 14, 12, 5, 5.4],
    [maya, "2026-03-01", 12, 9, 13.1, 16, 14, 6, 5.2],
    [maya, "2026-03-10", 18, 14, 11.8, 19, 17, 7, 5.0],
    [leo, "2026-02-20", 6, 10, 13.5, 12, 15, 6, 5.1],
    [leo, "2026-03-01", 9, 14, 12.4, 14, 18, 7, 4.9],
    [leo, "2026-03-10", 11, 20, 11.5, 16, 21, 8, 4.7],
  ] as const;

  for (const s of skills) {
    await sql(
      `insert into skill_tests (owner_sub, player_id, tested_on, juggling_left, juggling_right, cone_dribble_sec, wall_pass_left, wall_pass_right, shooting_hits, sprint_sec)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [ownerSub, ...s],
    );
  }

  for (const id of ids) {
    await syncBadges(ownerSub, id);
    const tests = await sql<SkillTest>(
      `select * from skill_tests where player_id = $1 order by tested_on`,
      [id],
    );
    const recentGames = await sql<Game>(
      `select * from games where player_id = $1 order by played_on desc limit 5`,
      [id],
    );
    const player = await sql<{ name: string }>(`select name from players where id = $1`, [id]);
    const plan = generatePracticePlan({
      playerName: player[0].name,
      tests,
      games: recentGames,
    });
    await sql(
      `insert into practice_plans (owner_sub, player_id, week_start, title, duration_min, warm_up, drills, finisher, focus_skills)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        ownerSub,
        id,
        plan.week_start,
        plan.title,
        plan.duration_min,
        JSON.stringify(plan.warm_up),
        JSON.stringify(plan.drills),
        JSON.stringify(plan.finisher),
        plan.focus_skills,
      ],
    );
  }

  await sql(
    `insert into app_meta (key, value) values ($1, $2)
     on conflict (key) do update set value = $2, updated_at = now()`,
    [`seeded:${ownerSub}`, DEMO_OWNER_HINT],
  );

  return { seeded: true };
}

export async function resetFamilyData(ownerSub: string): Promise<void> {
  await sql(`delete from players where owner_sub = $1`, [ownerSub]);
  await sql(`delete from app_meta where key = $1`, [`seeded:${ownerSub}`]);
  await ensureSeeded(ownerSub);
}
