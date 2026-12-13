import type { Game, SkillTest } from "./types";
import { personalBests } from "./badges";

type WeakSkill = {
  skill: string;
  label: string;
  reason: string;
};

const DRILLS: Record<
  string,
  { title: string; minutes: number; steps: string[] }
> = {
  juggling: {
    title: "Soft Touch Juggles",
    minutes: 4,
    steps: [
      "Drop the ball and try 5 juggles with your weaker foot.",
      "Switch feet and match that number.",
      "Challenge: beat yesterday’s best by 1!",
    ],
  },
  cone: {
    title: "Cone Weave Race",
    minutes: 5,
    steps: [
      "Set 5 cones in a zigzag about 2 big steps apart.",
      "Dribble through, turn, and come back.",
      "Time yourself — try to go smoother, not just faster.",
    ],
  },
  wall: {
    title: "Wall Pass Pop",
    minutes: 4,
    steps: [
      "Stand 6–8 steps from a wall with your ball.",
      "Pass with the inside of one foot for 30 seconds.",
      "Switch feet for 30 seconds. Count clean passes!",
    ],
  },
  shooting: {
    title: "Target Shots",
    minutes: 5,
    steps: [
      "Use a small goal, cones as posts, or a wall target.",
      "Take 10 shots from a comfortable spot.",
      "Plant foot next to the ball, eyes on target, follow through.",
    ],
  },
  sprint: {
    title: "Go-and-Back Bursts",
    minutes: 3,
    steps: [
      "Mark a start and a cone 10–15 steps away.",
      "Sprint out and jog back. Rest 20 seconds.",
      "Do 4–6 reps. Stay tall and pump your arms!",
    ],
  },
  first_touch: {
    title: "Cushion First Touch",
    minutes: 4,
    steps: [
      "Toss the ball up gently (or bounce off a wall).",
      "Take a soft first touch into space with the inside of your foot.",
      "Do 10 each foot. Quiet touch = winning touch.",
    ],
  },
};

function weekStart(d = new Date()): string {
  const x = new Date(d);
  const day = x.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  x.setDate(x.getDate() + diff);
  return x.toISOString().slice(0, 10);
}

function findWeakSkills(tests: SkillTest[], games: Game[]): WeakSkill[] {
  const pbs = personalBests(tests);
  const weak: WeakSkill[] = [];

  if ((pbs.juggling_left ?? 0) < 15 || (pbs.juggling_right ?? 0) < 15) {
    weak.push({
      skill: "juggling",
      label: "juggling",
      reason: "build soft touches on both feet",
    });
  }
  if (pbs.cone_dribble_sec == null || pbs.cone_dribble_sec > 12) {
    weak.push({
      skill: "cone",
      label: "dribbling",
      reason: "quicker, tighter cone runs",
    });
  }
  if ((pbs.wall_pass_left ?? 0) < 18 || (pbs.wall_pass_right ?? 0) < 18) {
    weak.push({
      skill: "wall",
      label: "passing",
      reason: "cleaner wall passes both feet",
    });
  }
  if ((pbs.shooting_hits ?? 0) < 7) {
    weak.push({
      skill: "shooting",
      label: "shooting",
      reason: "more accurate finishing",
    });
  }
  if (pbs.sprint_sec == null || pbs.sprint_sec > 5.2) {
    weak.push({
      skill: "sprint",
      label: "speed",
      reason: "sharper short sprints",
    });
  }

  const notes = games
    .slice(0, 3)
    .map((g) => (g.work_on || "").toLowerCase())
    .join(" ");
  if (notes.includes("first touch") || notes.includes("control")) {
    weak.unshift({
      skill: "first_touch",
      label: "first touch",
      reason: "from recent game notes",
    });
  } else if (notes.includes("shot") || notes.includes("finish")) {
    weak.unshift({
      skill: "shooting",
      label: "shooting",
      reason: "from recent game notes",
    });
  } else if (notes.includes("pass")) {
    weak.unshift({
      skill: "wall",
      label: "passing",
      reason: "from recent game notes",
    });
  } else if (notes.includes("dribble") || notes.includes("1v1")) {
    weak.unshift({
      skill: "cone",
      label: "dribbling",
      reason: "from recent game notes",
    });
  }

  const seen = new Set<string>();
  return weak
    .filter((w) => {
      if (seen.has(w.skill)) return false;
      seen.add(w.skill);
      return true;
    })
    .slice(0, 3);
}

export function generatePracticePlan(input: {
  playerName: string;
  tests: SkillTest[];
  games: Game[];
}) {
  const weak = findWeakSkills(input.tests, input.games);
  const fillers: WeakSkill[] = [
    { skill: "juggling", label: "juggling", reason: "keep both feet sharp" },
    { skill: "shooting", label: "shooting", reason: "fun finishing reps" },
    { skill: "cone", label: "dribbling", reason: "quick feet refresher" },
  ];
  const focus: WeakSkill[] = [...weak];
  for (const f of fillers) {
    if (focus.length >= 3) break;
    if (!focus.some((w) => w.skill === f.skill)) focus.push(f);
  }

  const drills = focus.slice(0, 3).map((w) => ({
    ...DRILLS[w.skill],
    skill: w.label,
  }));

  const duration =
    3 +
    drills.reduce((s, d) => s + d.minutes, 0) +
    3;

  return {
    week_start: weekStart(),
    title: `${input.playerName}'s backyard session`,
    duration_min: Math.min(20, Math.max(15, duration)),
    warm_up: {
      title: "Easy warm-up",
      minutes: 3,
      steps: [
        "Jog around the yard twice.",
        "10 open-gate hip swings each side.",
        "20 gentle toe taps on the ball.",
      ],
    },
    drills,
    finisher: {
      title: "Fun finisher: World Cup!",
      minutes: 3,
      steps: [
        "Parent or sibling is keeper (or use a small goal).",
        "Take turns shooting. First to 3 goals wins.",
        "Celebrate every great try — high fives required!",
      ],
    },
    focus_skills: focus.map((f) => f.label),
    focus_reasons: focus.map((f) => f.reason),
  };
}
