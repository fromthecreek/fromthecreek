"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { Badge, Game, Player, PracticePlan, SkillTest } from "@/lib/types";

type DashCard = {
  player: Player;
  recentGames: Game[];
  personalBests: Record<string, number | null>;
  badges: Badge[];
  practicePlan: PracticePlan | null;
};

export default function KidProgressPage() {
  const params = useParams<{ id: string }>();
  const [card, setCard] = useState<DashCard | null>(null);
  const [tests, setTests] = useState<SkillTest[]>([]);

  useEffect(() => {
    async function load() {
      const dash = await fetch("/api/dashboard", { cache: "no-store" }).then((r) => r.json());
      const found = (dash.cards as DashCard[]).find((c) => c.player.id === params.id);
      setCard(found || null);
      if (found) {
        const skills = await fetch(`/api/skills?playerId=${found.player.id}`, {
          cache: "no-store",
        }).then((r) => r.json());
        setTests(skills.tests || []);
      }
    }
    void load();
  }, [params.id]);

  if (!card) {
    return (
      <main className="panel mt-8 text-center">
        <p className="font-bold">Loading your progress…</p>
        <Link href="/" className="mt-3 inline-block text-pitch-700">
          Back
        </Link>
      </main>
    );
  }

  const p = card.player;

  return (
    <main className="space-y-5 pb-8">
      <header className="rounded-[2rem] bg-gradient-to-br from-sky-500 to-pitch-500 px-5 py-6 text-white shadow-soft">
        <p className="text-sm font-bold uppercase tracking-wide text-white/80">My Progress</p>
        <h1 className="font-display text-4xl font-semibold">{p.name}</h1>
        <p className="mt-1 font-semibold text-white/90">
          #{p.jersey_number ?? "—"} · {p.position || "Player"} · You’re doing awesome!
        </p>
        <Link href="/" className="mt-4 inline-flex btn-ghost !bg-white/20 !text-white !ring-white/30">
          Parent home
        </Link>
      </header>

      <section className="panel space-y-2">
        <h2 className="font-display text-2xl font-semibold text-pitch-800">Season goals</h2>
        <ul className="space-y-2">
          {p.goals.map((g) => (
            <li key={g} className="rounded-2xl bg-pitch-50 px-3 py-3 text-base font-bold">
              ⭐ {g}
            </li>
          ))}
        </ul>
      </section>

      <section className="panel space-y-2">
        <h2 className="font-display text-2xl font-semibold text-pitch-800">Badges</h2>
        <div className="flex flex-wrap gap-2">
          {card.badges.map((b) => (
            <span
              key={b.id}
              className="rounded-2xl bg-sun-400/30 px-3 py-2 text-sm font-extrabold"
            >
              {b.title}
            </span>
          ))}
          {card.badges.length === 0 && (
            <p className="text-sm font-semibold text-ink-700/60">Keep practicing to earn badges!</p>
          )}
        </div>
      </section>

      <section className="panel space-y-2">
        <h2 className="font-display text-2xl font-semibold text-pitch-800">Best so far</h2>
        <div className="grid grid-cols-2 gap-2 text-sm font-bold">
          <div className="rounded-2xl bg-pitch-50 p-3">
            Juggles {card.personalBests.juggling_left ?? "—"} / {card.personalBests.juggling_right ?? "—"}
          </div>
          <div className="rounded-2xl bg-pitch-50 p-3">
            Cone {card.personalBests.cone_dribble_sec ?? "—"}s
          </div>
          <div className="rounded-2xl bg-pitch-50 p-3">
            Shoot {card.personalBests.shooting_hits ?? "—"}/10
          </div>
          <div className="rounded-2xl bg-pitch-50 p-3">
            Sprint {card.personalBests.sprint_sec ?? "—"}s
          </div>
        </div>
        <p className="text-xs font-semibold text-ink-700/50">{tests.length} skill tests logged</p>
      </section>

      <section className="panel space-y-2">
        <h2 className="font-display text-2xl font-semibold text-pitch-800">Recent games</h2>
        {card.recentGames.map((g) => (
          <div key={g.id} className="rounded-2xl bg-pitch-50 px-3 py-3 font-bold">
            vs {g.opponent} · {g.result} · {g.goals} goals · {g.assists} assists
            {g.went_well && (
              <p className="mt-1 text-sm font-semibold text-pitch-700">Went well: {g.went_well}</p>
            )}
          </div>
        ))}
      </section>

      {card.practicePlan && (
        <section className="panel space-y-2">
          <h2 className="font-display text-2xl font-semibold text-sky-600">This week’s practice</h2>
          <p className="font-bold">
            {card.practicePlan.title} · {card.practicePlan.duration_min} min
          </p>
          <p className="text-sm font-semibold">
            Warm-up: {card.practicePlan.warm_up?.title}
          </p>
          <ul className="list-disc pl-5 text-sm font-semibold">
            {(card.practicePlan.drills || []).map((d) => (
              <li key={d.title}>{d.title}</li>
            ))}
          </ul>
          <p className="text-sm font-bold text-sun-600">
            Finisher: {card.practicePlan.finisher?.title}
          </p>
        </section>
      )}
    </main>
  );
}
