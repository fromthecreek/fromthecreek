"use client";

import { useCallback, useEffect, useState } from "react";
import { PlayerPicker } from "@/components/PlayerPicker";
import { dateOnly } from "@/lib/dates";
import type { Player, PracticePlan } from "@/lib/types";

export default function PracticePage() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [playerId, setPlayerId] = useState("");
  const [plans, setPlans] = useState<PracticePlan[]>([]);
  const [busy, setBusy] = useState(false);

  const loadPlayers = useCallback(async () => {
    const res = await fetch("/api/players", { cache: "no-store" });
    const list = (await res.json()) as Player[];
    setPlayers(list);
    if (!playerId && list[0]) setPlayerId(list[0].id);
  }, [playerId]);

  const loadPlans = useCallback(async () => {
    if (!playerId) return;
    const res = await fetch(`/api/practice?playerId=${playerId}`, { cache: "no-store" });
    setPlans(await res.json());
  }, [playerId]);

  useEffect(() => {
    void loadPlayers();
  }, [loadPlayers]);

  useEffect(() => {
    void loadPlans();
  }, [loadPlans]);

  async function generate() {
    if (!playerId) return;
    setBusy(true);
    try {
      await fetch("/api/practice", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ player_id: playerId }),
      });
      await loadPlans();
    } finally {
      setBusy(false);
    }
  }

  const latest = plans[0];

  return (
    <main className="space-y-5">
      <header>
        <h1 className="font-display text-3xl font-semibold text-pitch-800">Practice</h1>
        <p className="mt-1 font-semibold text-ink-700/70">
          15–20 min backyard sessions · ball, cones, wall/small goal.
        </p>
      </header>

      <PlayerPicker players={players} value={playerId} onChange={setPlayerId} />

      <button type="button" className="btn-primary w-full" disabled={busy} onClick={() => void generate()}>
        {busy ? "Building session…" : "Generate this week’s plan"}
      </button>

      {latest && <PlanCard plan={latest} highlight />}

      {plans.slice(1).map((p) => (
        <PlanCard key={p.id} plan={p} />
      ))}
    </main>
  );
}

function PlanCard({ plan, highlight }: { plan: PracticePlan; highlight?: boolean }) {
  return (
    <article
      className={`panel space-y-4 ${highlight ? "ring-2 ring-sun-400" : ""}`}
    >
      <div>
        <h2 className="font-display text-2xl font-semibold text-pitch-800">{plan.title}</h2>
        <p className="text-sm font-bold text-ink-700/70">
          Week of {dateOnly(plan.week_start)} · {plan.duration_min} minutes
        </p>
        <p className="mt-1 text-sm font-semibold text-sky-600">
          Focus: {(plan.focus_skills || []).join(", ")}
        </p>
      </div>

      <Block block={plan.warm_up} tone="warm" />
      {(plan.drills || []).map((d) => (
        <Block key={d.title + d.skill} block={d} tone="drill" skill={d.skill} />
      ))}
      <Block block={plan.finisher} tone="fun" />
    </article>
  );
}

function Block({
  block,
  tone,
  skill,
}: {
  block: { title: string; minutes: number; steps: string[] };
  tone: "warm" | "drill" | "fun";
  skill?: string;
}) {
  const bg =
    tone === "warm" ? "bg-sun-400/20" : tone === "fun" ? "bg-sky-500/15" : "bg-pitch-50";
  return (
    <div className={`rounded-2xl ${bg} p-3`}>
      <h3 className="font-display text-lg font-semibold">
        {block.title}{" "}
        <span className="text-sm font-bold text-ink-700/60">
          · {block.minutes} min{skill ? ` · ${skill}` : ""}
        </span>
      </h3>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm font-semibold">
        {(block.steps || []).map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </div>
  );
}
