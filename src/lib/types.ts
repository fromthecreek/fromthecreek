export type Player = {
  id: string;
  owner_sub: string;
  name: string;
  age: number | null;
  team: string | null;
  position: string | null;
  jersey_number: number | null;
  photo_media_id: string | null;
  goals: string[];
  created_at: string;
  updated_at: string;
};

export type Game = {
  id: string;
  owner_sub: string;
  player_id: string;
  played_on: string;
  opponent: string;
  result: "W" | "L" | "D";
  minutes: number;
  position: string | null;
  goals: number;
  assists: number;
  shots: number;
  saves: number;
  went_well: string | null;
  work_on: string | null;
  created_at: string;
};

export type SkillTest = {
  id: string;
  owner_sub: string;
  player_id: string;
  tested_on: string;
  juggling_left: number | null;
  juggling_right: number | null;
  cone_dribble_sec: number | null;
  wall_pass_left: number | null;
  wall_pass_right: number | null;
  shooting_hits: number | null;
  sprint_sec: number | null;
  notes: string | null;
  created_at: string;
};

export type Badge = {
  id: string;
  owner_sub: string;
  player_id: string;
  code: string;
  title: string;
  description: string;
  earned_at: string;
};

export type VideoFeedback = {
  id: string;
  owner_sub: string;
  player_id: string;
  media_id: string;
  tips: string[];
  drill: string | null;
  source: string;
  created_at: string;
};

export type PracticePlan = {
  id: string;
  owner_sub: string;
  player_id: string;
  week_start: string;
  title: string;
  duration_min: number;
  warm_up: { title: string; minutes: number; steps: string[] };
  drills: { title: string; minutes: number; steps: string[]; skill: string }[];
  finisher: { title: string; minutes: number; steps: string[] };
  focus_skills: string[];
  created_at: string;
};
