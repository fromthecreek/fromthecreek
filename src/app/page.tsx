"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { shortDate } from "@/lib/dates";
import type { Badge, Game, Player, PracticePlan } from "@/lib/types";

type Card = {
  player: Player;
  recentGames: Game[];
  personalBests: Record<string, number | null>;
  badges: Badge[];
  practicePlan: PracticePlan | null;
};

export default function DashboardPage() {
  const [viewer, setViewer] = useState({ name: "Parent" });
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (!res.ok) throw new Error("Could not load dashboard");
      const data = await res.json();
      setViewer(data.viewer);
      setCards(data.cards);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function resetDemo() {
    if (!confirm("Clear family data and reload the Maya & Leo demo?")) return;
    setBusy(true);
    try {
      await fetch("/api/seed", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reset: true }),
      });
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="space-y-5">
      <header className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-pitch-600 via-pitch-500 to-sky-500 px-5 pb-6 pt-5 text-white shadow-soft">
        <div
          className="pointer-events-none absolute -right-8 -top-10 h-40 w-40 rounded-full bg-sun-400/40 blur-2xl"
          aria-hidden
        />
        <p className="text-sm font-bold uppercase tracking-wide text-white/80">Family coach</p>
        <h1 className="font-display text-4xl font-semibold leading-tight">Soccer Pro</h1>
        <p className="mt-2 max-w-[18rem] text-base font-semibold text-white/95">
          Hi {viewer.name.split(" ")[0]} — big buttons, quick logs, cheers for every try.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/games" className="btn-sun">
            Log a game
          </Link>
          <Link href="/players" className="btn-ghost !bg-white/20 !text-white !ring-white/40">
            Players
          </Link>
        </div>
      </header>

      {error && <p className="panel text-sm font-bold text-red-700">{error}</p>}
      {loading && <p className="panel text-center font-bold text-pitch-700">Loading pitch…</p>}

      {!loading &&
        cards.map((card) => (
          <section key={card.player.id} className="panel space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-semibold text-pitch-800">
                  {card.player.name}
                </h2>
                <p className="text-sm font-semibold text-ink-700/70">
                  #{card.player.jersey_number ?? "—"} · {card.player.position || "Player"} ·{" "}
                  {card.player.team || "Team TBD"}
                </p>
              </div>
              <Link
                href={`/kid/${card.player.id}`}
                className="btn-ghost !min-h-10 !px-3 !text-sm"
              >
                Kid view
              </Link>
            </div>

            <div>
              <h3 className="mb-2 text-sm font-extrabold uppercase tracking-wide text-pitch-700">
                Recent games
              </h3>
              <ul className="space-y-2">
                {card.recentGames.length === 0 && (
                  <li className="text-sm text-ink-700/60">No games yet.</li>
                )}
                {card.recentGames.map((g) => (
                  <li
                    key={g.id}
                    className="flex items-center justify-between rounded-2xl bg-pitch-50 px-3 py-2 text-sm font-bold"
                  >
                    <span>
                      vs {g.opponent}{" "}
                      <span className="text-ink-700/50">{shortDate(g.played_on)}</span>
                    </span>
                    <span
                      className={
                        g.result === "W"
                          ? "text-pitch-700"
                          : g.result === "D"
                            ? "text-sky-600"
                            : "text-sun-600"
                      }
                    >
                      {g.result} · {g.goals}G {g.assists}A
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="mb-2 text-sm font-extrabold uppercase tracking-wide text-pitch-700">
                Latest PBs
              </h3>
              <div className="grid grid-cols-2 gap-2 text-sm font-bold">
                <Pb label="Juggle L/R" value={`${card.personalBests.juggling_left ?? "—"} / ${card.personalBests.juggling_right ?? "—"}`} />
                <Pb label="Cone" value={card.personalBests.cone_dribble_sec != null ? `${card.personalBests.cone_dribble_sec}s` : "—"} />
                <Pb label="Shoot /10" value={card.personalBests.shooting_hits ?? "—"} />
                <Pb label="Sprint" value={card.personalBests.sprint_sec != null ? `${card.personalBests.sprint_sec}s` : "—"} />
              </div>
            </div>

            {card.badges.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-extrabold uppercase tracking-wide text-pitch-700">
                  Badges
                </h3>
                <div className="flex flex-wrap gap-2">
                  {card.badges.map((b) => (
                    <span
                      key={b.id}
                      className="rounded-full bg-sun-400/30 px-3 py-1 text-xs font-extrabold text-ink-800"
                      title={b.description}
                    >
                      {b.title}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {card.practicePlan && (
              <div className="rounded-2xl bg-sky-500/10 p-3">
                <h3 className="font-display text-lg font-semibold text-sky-600">
                  This week’s practice
                </h3>
                <p className="text-sm font-semibold text-ink-700">
                  {card.practicePlan.title} · {card.practicePlan.duration_min} min
                </p>
                <p className="mt-1 text-sm text-ink-700/70">
                  Focus: {(card.practicePlan.focus_skills || []).join(", ")}
                </p>
                <Link href="/practice" className="mt-2 inline-block text-sm font-extrabold text-sky-600">
                  Open plan →
                </Link>
              </div>
            )}
          </section>
        ))}

      <section className="panel space-y-3">
        <h2 className="font-display text-xl font-semibold">Quick links</h2>
        <div className="grid grid-cols-2 gap-2">
          <Link href="/skills" className="btn-ghost">
            Skill tests
          </Link>
          <Link href="/videos" className="btn-ghost">
            Video tips
          </Link>
          <Link href="/practice" className="btn-ghost">
            Practice plans
          </Link>
          <Link href="/players" className="btn-ghost">
            Edit players
          </Link>
        </div>
        <button
          type="button"
          className="btn-ghost w-full !text-sm"
          disabled={busy}
          onClick={() => void resetDemo()}
        >
          {busy ? "Resetting…" : "Clear & reload demo kids"}
        </button>
      </section>
    </main>
  );
}

function Pb({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl bg-pitch-50 px-3 py-2">
      <div className="text-[11px] uppercase tracking-wide text-pitch-700/70">{label}</div>
      <div className="text-base text-pitch-900">{value}</div>
    </div>
  );
}
