"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PlayerPicker } from "@/components/PlayerPicker";
import { SkillChart } from "@/components/SkillChart";
import { shortDate } from "@/lib/dates";
import type { Badge, Player, SkillTest } from "@/lib/types";

export default function SkillsPage() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [playerId, setPlayerId] = useState("");
  const [tests, setTests] = useState<SkillTest[]>([]);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [pbs, setPbs] = useState<Record<string, number | null>>({});
  const [chart, setChart] = useState<"juggle" | "cone" | "wall" | "shoot" | "sprint">("juggle");
  const [form, setForm] = useState({
    tested_on: new Date().toISOString().slice(0, 10),
    juggling_left: "",
    juggling_right: "",
    cone_dribble_sec: "",
    wall_pass_left: "",
    wall_pass_right: "",
    shooting_hits: "",
    sprint_sec: "",
  });
  const [msg, setMsg] = useState("");

  const loadPlayers = useCallback(async () => {
    const res = await fetch("/api/players", { cache: "no-store" });
    const list = (await res.json()) as Player[];
    setPlayers(list);
    if (!playerId && list[0]) setPlayerId(list[0].id);
  }, [playerId]);

  const loadSkills = useCallback(async () => {
    if (!playerId) return;
    const res = await fetch(`/api/skills?playerId=${playerId}`, { cache: "no-store" });
    const data = await res.json();
    setTests(data.tests);
    setBadges(data.badges);
    setPbs(data.personalBests);
  }, [playerId]);

  useEffect(() => {
    void loadPlayers();
  }, [loadPlayers]);

  useEffect(() => {
    void loadSkills();
  }, [loadSkills]);

  const series = useMemo(() => {
    return tests.map((t) => {
      const date = shortDate(t.tested_on);
      switch (chart) {
        case "cone":
          return { date, value: t.cone_dribble_sec != null ? Number(t.cone_dribble_sec) : null };
        case "wall":
          return {
            date,
            value: Math.max(Number(t.wall_pass_left || 0), Number(t.wall_pass_right || 0)) || null,
          };
        case "shoot":
          return { date, value: t.shooting_hits != null ? Number(t.shooting_hits) : null };
        case "sprint":
          return { date, value: t.sprint_sec != null ? Number(t.sprint_sec) : null };
        default:
          return {
            date,
            value: Math.max(Number(t.juggling_left || 0), Number(t.juggling_right || 0)) || null,
          };
      }
    });
  }, [tests, chart]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!playerId) return;
    const num = (v: string) => (v === "" ? null : Number(v));
    const res = await fetch("/api/skills", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        player_id: playerId,
        tested_on: form.tested_on,
        juggling_left: num(form.juggling_left),
        juggling_right: num(form.juggling_right),
        cone_dribble_sec: num(form.cone_dribble_sec),
        wall_pass_left: num(form.wall_pass_left),
        wall_pass_right: num(form.wall_pass_right),
        shooting_hits: num(form.shooting_hits),
        sprint_sec: num(form.sprint_sec),
      }),
    });
    if (!res.ok) {
      setMsg("Could not save");
      return;
    }
    setMsg("Skill test saved — badges updated!");
    setForm({
      ...form,
      juggling_left: "",
      juggling_right: "",
      cone_dribble_sec: "",
      wall_pass_left: "",
      wall_pass_right: "",
      shooting_hits: "",
      sprint_sec: "",
    });
    await loadSkills();
  }

  return (
    <main className="space-y-5">
      <header>
        <h1 className="font-display text-3xl font-semibold text-pitch-800">Skills</h1>
        <p className="mt-1 font-semibold text-ink-700/70">
          Repeatable drills, charts, and kid-friendly badges.
        </p>
      </header>

      <PlayerPicker players={players} value={playerId} onChange={setPlayerId} />

      <form onSubmit={(e) => void submit(e)} className="panel space-y-3">
        <h2 className="font-display text-xl font-semibold">New skill test</h2>
        <div>
          <label className="label" htmlFor="tested">
            Date
          </label>
          <input
            id="tested"
            type="date"
            className="field"
            value={form.tested_on}
            onChange={(e) => setForm({ ...form, tested_on: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Juggle L" value={form.juggling_left} onChange={(v) => setForm({ ...form, juggling_left: v })} />
          <Field label="Juggle R" value={form.juggling_right} onChange={(v) => setForm({ ...form, juggling_right: v })} />
          <Field label="Cone (sec)" value={form.cone_dribble_sec} onChange={(v) => setForm({ ...form, cone_dribble_sec: v })} />
          <Field label="Sprint (sec)" value={form.sprint_sec} onChange={(v) => setForm({ ...form, sprint_sec: v })} />
          <Field label="Wall L /60s" value={form.wall_pass_left} onChange={(v) => setForm({ ...form, wall_pass_left: v })} />
          <Field label="Wall R /60s" value={form.wall_pass_right} onChange={(v) => setForm({ ...form, wall_pass_right: v })} />
          <Field label="Shoot hits/10" value={form.shooting_hits} onChange={(v) => setForm({ ...form, shooting_hits: v })} />
        </div>
        <button type="submit" className="btn-primary w-full">
          Save skill test
        </button>
        {msg && <p className="text-sm font-bold text-pitch-700">{msg}</p>}
      </form>

      <section className="panel space-y-3">
        <h2 className="font-display text-xl font-semibold">Personal bests</h2>
        <div className="grid grid-cols-2 gap-2 text-sm font-bold">
          <Pb label="Juggle L/R" value={`${pbs.juggling_left ?? "—"} / ${pbs.juggling_right ?? "—"}`} />
          <Pb label="Cone" value={pbs.cone_dribble_sec != null ? `${pbs.cone_dribble_sec}s` : "—"} />
          <Pb label="Wall L/R" value={`${pbs.wall_pass_left ?? "—"} / ${pbs.wall_pass_right ?? "—"}`} />
          <Pb label="Shoot / Sprint" value={`${pbs.shooting_hits ?? "—"} / ${pbs.sprint_sec ?? "—"}s`} />
        </div>
      </section>

      <section className="panel space-y-3">
        <h2 className="font-display text-xl font-semibold">Trend</h2>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["juggle", "Juggle"],
              ["cone", "Cone"],
              ["wall", "Wall"],
              ["shoot", "Shoot"],
              ["sprint", "Sprint"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={`btn !min-h-10 !px-3 !text-sm ${
                chart === k ? "bg-pitch-600 text-white" : "btn-ghost"
              }`}
              onClick={() => setChart(k)}
            >
              {label}
            </button>
          ))}
        </div>
        <SkillChart
          data={series}
          color={chart === "sprint" || chart === "cone" ? "#2aa9e0" : "#249a48"}
          invertBetter={chart === "sprint" || chart === "cone"}
        />
      </section>

      <section className="panel space-y-3">
        <h2 className="font-display text-xl font-semibold">Badges</h2>
        <div className="flex flex-wrap gap-2">
          {badges.length === 0 && (
            <p className="text-sm text-ink-700/60">Earn badges by hitting milestones!</p>
          )}
          {badges.map((b) => (
            <div
              key={b.id}
              className="rounded-2xl bg-sun-400/25 px-3 py-2 text-sm font-extrabold text-ink-800"
            >
              <div>{b.title}</div>
              <div className="text-xs font-semibold text-ink-700/70">{b.description}</div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="label">{label}</label>
      <input className="field" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function Pb({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-pitch-50 px-3 py-2">
      <div className="text-[11px] uppercase text-pitch-700/70">{label}</div>
      <div>{value}</div>
    </div>
  );
}
