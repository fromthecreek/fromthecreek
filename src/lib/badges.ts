import { sql } from "./db";
import type { SkillTest } from "./types";

type BadgeDef = {
  code: string;
  title: string;
  description: string;
  check: (tests: SkillTest[]) => boolean;
};

const DEFS: BadgeDef[] = [
  {
    code: "juggle_10",
    title: "Juggle Star",
    description: "10 juggles on either foot!",
    check: (t) => t.some((x) => (x.juggling_left ?? 0) >= 10 || (x.juggling_right ?? 0) >= 10),
  },
  {
    code: "juggle_25",
    title: "Keepy-Uppy Champ",
    description: "25 juggles on either foot!",
    check: (t) => t.some((x) => (x.juggling_left ?? 0) >= 25 || (x.juggling_right ?? 0) >= 25),
  },
  {
    code: "cone_under_12",
    title: "Quick Feet",
    description: "Cone dribble under 12 seconds!",
    check: (t) => t.some((x) => x.cone_dribble_sec != null && Number(x.cone_dribble_sec) < 12),
  },
  {
    code: "wall_20",
    title: "Wall Wizard",
    description: "20 wall passes in 60 seconds!",
    check: (t) => t.some((x) => (x.wall_pass_left ?? 0) >= 20 || (x.wall_pass_right ?? 0) >= 20),
  },
  {
    code: "shoot_7",
    title: "Sharp Shooter",
    description: "Hit 7 out of 10 shots!",
    check: (t) => t.some((x) => (x.shooting_hits ?? 0) >= 7),
  },
  {
    code: "shoot_9",
    title: "Net Finder",
    description: "Hit 9 out of 10 shots!",
    check: (t) => t.some((x) => (x.shooting_hits ?? 0) >= 9),
  },
  {
    code: "sprint_sub_5",
    title: "Lightning Legs",
    description: "Sprint under 5 seconds!",
    check: (t) => t.some((x) => x.sprint_sec != null && Number(x.sprint_sec) < 5),
  },
  {
    code: "first_test",
    title: "Practice Starter",
    description: "Logged your first skill test!",
    check: (t) => t.length >= 1,
  },
  {
    code: "five_tests",
    title: "Hard Worker",
    description: "Completed 5 skill tests!",
    check: (t) => t.length >= 5,
  },
];

export async function syncBadges(ownerSub: string, playerId: string): Promise<void> {
  const tests = await sql<SkillTest>(
    `select * from skill_tests where player_id = $1 and owner_sub = $2 order by tested_on`,
    [playerId, ownerSub],
  );
  for (const def of DEFS) {
    if (!def.check(tests)) continue;
    await sql(
      `insert into badges (owner_sub, player_id, code, title, description)
       values ($1, $2, $3, $4, $5)
       on conflict (player_id, code) do nothing`,
      [ownerSub, playerId, def.code, def.title, def.description],
    );
  }
}

export function personalBests(tests: SkillTest[]) {
  const num = (v: number | null | undefined) => (v == null ? null : Number(v));
  const bestMax = (vals: (number | null)[]) => {
    const n = vals.filter((v): v is number => v != null);
    return n.length ? Math.max(...n) : null;
  };
  const bestMin = (vals: (number | null)[]) => {
    const n = vals.filter((v): v is number => v != null);
    return n.length ? Math.min(...n) : null;
  };
  return {
    juggling_left: bestMax(tests.map((t) => num(t.juggling_left))),
    juggling_right: bestMax(tests.map((t) => num(t.juggling_right))),
    cone_dribble_sec: bestMin(tests.map((t) => num(t.cone_dribble_sec))),
    wall_pass_left: bestMax(tests.map((t) => num(t.wall_pass_left))),
    wall_pass_right: bestMax(tests.map((t) => num(t.wall_pass_right))),
    shooting_hits: bestMax(tests.map((t) => num(t.shooting_hits))),
    sprint_sec: bestMin(tests.map((t) => num(t.sprint_sec))),
  };
}
