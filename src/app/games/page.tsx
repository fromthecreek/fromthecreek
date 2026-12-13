"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PlayerPicker } from "@/components/PlayerPicker";
import { GameChart } from "@/components/GameChart";
import { dateOnly, shortDate } from "@/lib/dates";
import type { Game, Player } from "@/lib/types";

const today = () => new Date().toISOString().slice(0, 10);

export default function GamesPage() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [playerId, setPlayerId] = useState("");
  const [games, setGames] = useState<Game[]>([]);
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState({
    played_on: today(),
    opponent: "",
    result: "W" as "W" | "L" | "D",
    minutes: "40",
    position: "",
    goals: "0",
    assists: "0",
    shots: "0",
    saves: "0",
    went_well: "",
    work_on: "",
  });

  const loadPlayers = useCallback(async () => {
    const res = await fetch("/api/players", { cache: "no-store" });
    const list = (await res.json()) as Player[];
    setPlayers(list);
    if (!playerId && list[0]) setPlayerId(list[0].id);
  }, [playerId]);

  const loadGames = useCallback(async () => {
    if (!playerId) return;
    const res = await fetch(`/api/games?playerId=${playerId}`, { cache: "no-store" });
    setGames(await res.json());
  }, [playerId]);

  useEffect(() => {
    void loadPlayers();
  }, [loadPlayers]);

  useEffect(() => {
    void loadGames();
  }, [loadGames]);

  const totals = useMemo(() => {
    const n = games.length || 1;
    const sum = (k: keyof Game) => games.reduce((a, g) => a + Number(g[k] || 0), 0);
    return {
      games: games.length,
      goals: sum("goals"),
      assists: sum("assists"),
      shots: sum("shots"),
      saves: sum("saves"),
      minutes: sum("minutes"),
      avgGoals: (sum("goals") / n).toFixed(1),
      avgAssists: (sum("assists") / n).toFixed(1),
      avgShots: (sum("shots") / n).toFixed(1),
    };
  }, [games]);

  const chartData = useMemo(
    () =>
      [...games]
        .reverse()
        .map((g) => ({
          date: shortDate(g.played_on),
          goals: g.goals,
          assists: g.assists,
          shots: g.shots,
        })),
    [games],
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!playerId) return;
    const res = await fetch("/api/games", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        player_id: playerId,
        ...form,
        minutes: Number(form.minutes) || 0,
        goals: Number(form.goals) || 0,
        assists: Number(form.assists) || 0,
        shots: Number(form.shots) || 0,
        saves: Number(form.saves) || 0,
      }),
    });
    if (!res.ok) return;
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    setForm({
      ...form,
      opponent: "",
      goals: "0",
      assists: "0",
      shots: "0",
      saves: "0",
      went_well: "",
      work_on: "",
      played_on: today(),
    });
    await loadGames();
  }

  return (
    <main className="space-y-5">
      <header>
        <h1 className="font-display text-3xl font-semibold text-pitch-800">Game log</h1>
        <p className="mt-1 font-semibold text-ink-700/70">Sideline-fast — under a minute.</p>
      </header>

      <PlayerPicker players={players} value={playerId} onChange={setPlayerId} />

      <form onSubmit={(e) => void submit(e)} className="panel space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="date">
              Date
            </label>
            <input
              id="date"
              type="date"
              className="field"
              required
              value={form.played_on}
              onChange={(e) => setForm({ ...form, played_on: e.target.value })}
            />
          </div>
          <div>
            <label className="label" htmlFor="result">
              Result
            </label>
            <div className="flex gap-1">
              {(["W", "D", "L"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`btn flex-1 !min-h-12 ${
                    form.result === r ? "bg-pitch-600 text-white" : "btn-ghost"
                  }`}
                  onClick={() => setForm({ ...form, result: r })}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="opp">
            Opponent
          </label>
          <input
            id="opp"
            className="field"
            required
            value={form.opponent}
            onChange={(e) => setForm({ ...form, opponent: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Num label="Minutes" value={form.minutes} onChange={(v) => setForm({ ...form, minutes: v })} />
          <div>
            <label className="label" htmlFor="pos">
              Position
            </label>
            <input
              id="pos"
              className="field"
              value={form.position}
              onChange={(e) => setForm({ ...form, position: e.target.value })}
            />
          </div>
        </div>
        <div className="grid grid-cols-4 gap-2">
          <Num label="Goals" value={form.goals} onChange={(v) => setForm({ ...form, goals: v })} />
          <Num label="Assists" value={form.assists} onChange={(v) => setForm({ ...form, assists: v })} />
          <Num label="Shots" value={form.shots} onChange={(v) => setForm({ ...form, shots: v })} />
          <Num label="Saves" value={form.saves} onChange={(v) => setForm({ ...form, saves: v })} />
        </div>
        <div>
          <label className="label" htmlFor="well">
            What went well
          </label>
          <input
            id="well"
            className="field"
            value={form.went_well}
            onChange={(e) => setForm({ ...form, went_well: e.target.value })}
          />
        </div>
        <div>
          <label className="label" htmlFor="work">
            One thing to work on
          </label>
          <input
            id="work"
            className="field"
            value={form.work_on}
            onChange={(e) => setForm({ ...form, work_on: e.target.value })}
          />
        </div>
        <button type="submit" className="btn-primary w-full">
          {saved ? "Saved ✓" : "Save game"}
        </button>
      </form>

      <section className="panel space-y-3">
        <h2 className="font-display text-xl font-semibold">Season snapshot</h2>
        <div className="grid grid-cols-3 gap-2 text-center text-sm font-bold">
          <Stat label="Games" value={totals.games} />
          <Stat label="Goals" value={totals.goals} />
          <Stat label="Assists" value={totals.assists} />
          <Stat label="Avg G" value={totals.avgGoals} />
          <Stat label="Avg A" value={totals.avgAssists} />
          <Stat label="Avg shots" value={totals.avgShots} />
        </div>
        <GameChart data={chartData} />
      </section>

      <ul className="space-y-2">
        {games.map((g) => (
          <li key={g.id} className="panel !py-3">
            <div className="flex justify-between font-bold">
              <span>
                vs {g.opponent} · {dateOnly(g.played_on)}
              </span>
              <span>{g.result}</span>
            </div>
            <p className="text-sm font-semibold text-ink-700/70">
              {g.minutes}′ · {g.position || "—"} · {g.goals}G {g.assists}A {g.shots}S {g.saves} Sv
            </p>
            {(g.went_well || g.work_on) && (
              <p className="mt-1 text-sm">
                {g.went_well && <span className="text-pitch-700">✓ {g.went_well} </span>}
                {g.work_on && <span className="text-sun-600">→ {g.work_on}</span>}
              </p>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}

function Num({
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
      <input
        className="field"
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl bg-pitch-50 px-2 py-3">
      <div className="text-[11px] uppercase text-pitch-700/70">{label}</div>
      <div className="font-display text-xl text-pitch-900">{value}</div>
    </div>
  );
}
