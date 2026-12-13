create table if not exists players (
  id uuid primary key default gen_random_uuid(),
  owner_sub text not null,
  name text not null,
  age integer,
  team text,
  position text,
  jersey_number integer,
  photo_media_id uuid,
  goals text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists players_owner_idx on players (owner_sub);

create table if not exists media_files (
  id uuid primary key default gen_random_uuid(),
  owner_sub text not null,
  player_id uuid references players(id) on delete cascade,
  kind text not null check (kind in ('photo', 'video', 'frame')),
  filename text not null,
  mime_type text not null,
  byte_size integer not null,
  data bytea not null,
  created_at timestamptz not null default now()
);

create index if not exists media_owner_idx on media_files (owner_sub);
create index if not exists media_player_idx on media_files (player_id);

create table if not exists games (
  id uuid primary key default gen_random_uuid(),
  owner_sub text not null,
  player_id uuid not null references players(id) on delete cascade,
  played_on date not null,
  opponent text not null,
  result text not null check (result in ('W', 'L', 'D')),
  minutes integer not null default 0,
  position text,
  goals integer not null default 0,
  assists integer not null default 0,
  shots integer not null default 0,
  saves integer not null default 0,
  went_well text,
  work_on text,
  created_at timestamptz not null default now()
);

create index if not exists games_player_idx on games (player_id, played_on desc);

create table if not exists skill_tests (
  id uuid primary key default gen_random_uuid(),
  owner_sub text not null,
  player_id uuid not null references players(id) on delete cascade,
  tested_on date not null default current_date,
  juggling_left integer,
  juggling_right integer,
  cone_dribble_sec numeric(6,2),
  wall_pass_left integer,
  wall_pass_right integer,
  shooting_hits integer,
  sprint_sec numeric(6,2),
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists skill_tests_player_idx on skill_tests (player_id, tested_on desc);

create table if not exists badges (
  id uuid primary key default gen_random_uuid(),
  owner_sub text not null,
  player_id uuid not null references players(id) on delete cascade,
  code text not null,
  title text not null,
  description text not null,
  earned_at timestamptz not null default now(),
  unique (player_id, code)
);

create table if not exists video_feedback (
  id uuid primary key default gen_random_uuid(),
  owner_sub text not null,
  player_id uuid not null references players(id) on delete cascade,
  media_id uuid not null references media_files(id) on delete cascade,
  tips jsonb not null default '[]',
  drill text,
  source text not null default 'mock',
  created_at timestamptz not null default now()
);

create index if not exists video_feedback_player_idx on video_feedback (player_id, created_at desc);

create table if not exists practice_plans (
  id uuid primary key default gen_random_uuid(),
  owner_sub text not null,
  player_id uuid not null references players(id) on delete cascade,
  week_start date not null,
  title text not null,
  duration_min integer not null default 18,
  warm_up jsonb not null,
  drills jsonb not null,
  finisher jsonb not null,
  focus_skills text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists practice_plans_player_idx on practice_plans (player_id, week_start desc);

create table if not exists app_meta (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
