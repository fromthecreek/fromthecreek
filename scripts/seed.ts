/**
 * Seed / reset demo data for local development.
 * Usage: npm run seed | npm run reset
 * Stop the Next.js server first if using PGlite (.pglite is single-writer).
 */
import { readdir, readFile, rm } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const reset = process.argv.includes("--reset");

async function main() {
  if (reset) {
    await rm(".pglite", { recursive: true, force: true });
    console.log("Cleared .pglite/");
  }

  const db = new PGlite(".pglite");
  await db.exec("create table if not exists schema_migrations (name text primary key)");
  const done = new Set(
    (await db.query<{ name: string }>("select name from schema_migrations")).rows.map(
      (r) => r.name,
    ),
  );
  const files = (await readdir("migrations")).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files.filter((f) => !done.has(f))) {
    await db.transaction(async (tx) => {
      await tx.exec(await readFile(`migrations/${file}`, "utf8"));
      await tx.query("insert into schema_migrations (name) values ($1)", [file]);
    });
    console.log("migrated", file);
  }

  // Owner matches cursor/identity.dev.js simulated viewer sub
  const owner = "user:dev";
  const existing = await db.query<{ c: number }>(
    "select count(*)::int as c from players where owner_sub = $1",
    [owner],
  );
  if ((existing.rows[0]?.c ?? 0) > 0 && !reset) {
    console.log("Seed already present. Use npm run reset to clear and reseed.");
    await db.close();
    return;
  }

  if (reset) {
    // tables recreated after wipe
  }

  await db.query(`delete from players where owner_sub = $1`, [owner]);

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

  const playerIds: string[] = [];
  for (const kid of kids) {
    const row = await db.query<{ id: string }>(
      `insert into players (owner_sub, name, age, team, position, jersey_number, goals)
       values ($1, $2, $3, $4, $5, $6, $7) returning id`,
      [owner, kid.name, kid.age, kid.team, kid.position, kid.jersey, kid.goals],
    );
    playerIds.push(row.rows[0].id);
  }

  const [maya, leo] = playerIds;

  // Games
  const games = [
    [maya, "2026-02-28", "River Rovers", "W", 45, "Midfield", 1, 2, 4, 0, "Great switch passes", "Shoot earlier"],
    [maya, "2026-03-07", "Hilltop United", "D", 40, "Midfield", 0, 1, 2, 0, "Won midfield battles", "First touch when tired"],
    [maya, "2026-03-14", "Bay City", "W", 50, "Wing", 2, 1, 5, 0, "Two goals!", "Track back faster"],
    [leo, "2026-02-28", "River Rovers", "W", 35, "Forward", 2, 0, 6, 0, "Brave runs", "Hold the ball a beat"],
    [leo, "2026-03-07", "Hilltop United", "L", 40, "Forward", 0, 1, 3, 0, "Good assist", "Finish calmer"],
    [leo, "2026-03-14", "Bay City", "W", 45, "Forward", 1, 1, 4, 0, "Smart layoff", "1v1 to the endline"],
  ] as const;

  for (const g of games) {
    await db.query(
      `insert into games (owner_sub, player_id, played_on, opponent, result, minutes, position, goals, assists, shots, saves, went_well, work_on)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [owner, ...g],
    );
  }

  // Skill tests over time
  const skills = [
    [maya, "2026-02-20", 8, 6, 14.2, 14, 12, 5, 5.4],
    [maya, "2026-03-01", 12, 9, 13.1, 16, 14, 6, 5.2],
    [maya, "2026-03-10", 18, 14, 11.8, 19, 17, 7, 5.0],
    [leo, "2026-02-20", 6, 10, 13.5, 12, 15, 6, 5.1],
    [leo, "2026-03-01", 9, 14, 12.4, 14, 18, 7, 4.9],
    [leo, "2026-03-10", 11, 20, 11.5, 16, 21, 8, 4.7],
  ] as const;

  for (const s of skills) {
    await db.query(
      `insert into skill_tests (owner_sub, player_id, tested_on, juggling_left, juggling_right, cone_dribble_sec, wall_pass_left, wall_pass_right, shooting_hits, sprint_sec)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [owner, ...s],
    );
  }

  const badgeRows = [
    [maya, "first_test", "Practice Starter", "Logged your first skill test!"],
    [maya, "juggle_10", "Juggle Star", "10 juggles on either foot!"],
    [maya, "shoot_7", "Sharp Shooter", "Hit 7 out of 10 shots!"],
    [maya, "cone_under_12", "Quick Feet", "Cone dribble under 12 seconds!"],
    [leo, "first_test", "Practice Starter", "Logged your first skill test!"],
    [leo, "juggle_10", "Juggle Star", "10 juggles on either foot!"],
    [leo, "wall_20", "Wall Wizard", "20 wall passes in 60 seconds!"],
    [leo, "shoot_7", "Sharp Shooter", "Hit 7 out of 10 shots!"],
    [leo, "sprint_sub_5", "Lightning Legs", "Sprint under 5 seconds!"],
  ] as const;

  for (const b of badgeRows) {
    await db.query(
      `insert into badges (owner_sub, player_id, code, title, description) values ($1,$2,$3,$4,$5)
       on conflict (player_id, code) do nothing`,
      [owner, ...b],
    );
  }

  // Practice plans
  for (const [pid, name, focus] of [
    [maya, "Maya", ["juggling", "shooting", "dribbling"]],
    [leo, "Leo", ["first touch", "finishing", "1v1"]],
  ] as const) {
    await db.query(
      `insert into practice_plans (owner_sub, player_id, week_start, title, duration_min, warm_up, drills, finisher, focus_skills)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        owner,
        pid,
        "2026-03-09",
        `${name}'s backyard session`,
        18,
        JSON.stringify({
          title: "Easy warm-up",
          minutes: 3,
          steps: ["Jog around twice", "Hip swings", "Toe taps on the ball"],
        }),
        JSON.stringify([
          {
            title: "Soft Touch Juggles",
            minutes: 4,
            skill: focus[0],
            steps: ["5 juggles weak foot", "Match with strong foot", "Beat best by 1"],
          },
          {
            title: "Target Shots",
            minutes: 5,
            skill: focus[1],
            steps: ["10 shots at a target", "Plant foot beside ball", "Follow through"],
          },
          {
            title: "Cone Weave Race",
            minutes: 5,
            skill: focus[2],
            steps: ["5 cones zigzag", "Dribble out and back", "Smooth > rushed"],
          },
        ]),
        JSON.stringify({
          title: "World Cup finisher",
          minutes: 3,
          steps: ["First to 3 goals", "High fives every try"],
        }),
        focus,
      ],
    );
  }

  await db.query(
    `insert into app_meta (key, value) values ('seeded', 'true')
     on conflict (key) do update set value = 'true', updated_at = now()`,
  );

  console.log("Seeded Maya (10) and Leo (9) with games, skills, badges, practice plans.");
  await db.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
