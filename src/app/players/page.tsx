"use client";

import { useCallback, useEffect, useState } from "react";
import type { Player } from "@/lib/types";

const emptyForm = {
  name: "",
  age: "",
  team: "",
  position: "",
  jersey_number: "",
  goal1: "",
  goal2: "",
  goal3: "",
};

export default function PlayersPage() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/players", { cache: "no-store" });
    setPlayers(await res.json());
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function startEdit(p: Player) {
    setEditing(p.id);
    setForm({
      name: p.name,
      age: p.age?.toString() || "",
      team: p.team || "",
      position: p.position || "",
      jersey_number: p.jersey_number?.toString() || "",
      goal1: p.goals[0] || "",
      goal2: p.goals[1] || "",
      goal3: p.goals[2] || "",
    });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const payload = {
      name: form.name,
      age: form.age ? Number(form.age) : null,
      team: form.team || null,
      position: form.position || null,
      jersey_number: form.jersey_number ? Number(form.jersey_number) : null,
      goals: [form.goal1, form.goal2, form.goal3].filter(Boolean),
    };
    const res = await fetch(editing ? `/api/players/${editing}` : "/api/players", {
      method: editing ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      setMsg("Could not save player");
      return;
    }
    setForm(emptyForm);
    setEditing(null);
    setMsg(editing ? "Updated!" : "Player added!");
    await load();
  }

  async function onPhoto(playerId: string, file: File | null) {
    if (!file) return;
    const fd = new FormData();
    fd.set("player_id", playerId);
    fd.set("photo", file);
    await fetch("/api/photos", { method: "POST", body: fd });
    await load();
  }

  return (
    <main className="space-y-5">
      <header>
        <h1 className="font-display text-3xl font-semibold text-pitch-800">Players</h1>
        <p className="mt-1 font-semibold text-ink-700/70">Names, teams, season goals — parent only.</p>
      </header>

      <form onSubmit={(e) => void save(e)} className="panel space-y-3">
        <h2 className="font-display text-xl font-semibold">
          {editing ? "Edit player" : "Add a player"}
        </h2>
        <div>
          <label className="label" htmlFor="name">
            Name
          </label>
          <input
            id="name"
            className="field"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="age">
              Age
            </label>
            <input
              id="age"
              className="field"
              inputMode="numeric"
              value={form.age}
              onChange={(e) => setForm({ ...form, age: e.target.value })}
            />
          </div>
          <div>
            <label className="label" htmlFor="jersey">
              Jersey #
            </label>
            <input
              id="jersey"
              className="field"
              inputMode="numeric"
              value={form.jersey_number}
              onChange={(e) => setForm({ ...form, jersey_number: e.target.value })}
            />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="team">
            Team
          </label>
          <input
            id="team"
            className="field"
            value={form.team}
            onChange={(e) => setForm({ ...form, team: e.target.value })}
          />
        </div>
        <div>
          <label className="label" htmlFor="position">
            Position
          </label>
          <input
            id="position"
            className="field"
            value={form.position}
            onChange={(e) => setForm({ ...form, position: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <p className="label">Season goals (2–3)</p>
          {[1, 2, 3].map((n) => (
            <input
              key={n}
              className="field"
              placeholder={`Goal ${n}`}
              value={form[`goal${n}` as keyof typeof form]}
              onChange={(e) => setForm({ ...form, [`goal${n}`]: e.target.value })}
            />
          ))}
        </div>
        <div className="flex gap-2">
          <button type="submit" className="btn-primary flex-1">
            {editing ? "Save changes" : "Add player"}
          </button>
          {editing && (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setEditing(null);
                setForm(emptyForm);
              }}
            >
              Cancel
            </button>
          )}
        </div>
        {msg && <p className="text-sm font-bold text-pitch-700">{msg}</p>}
      </form>

      <ul className="space-y-3">
        {players.map((p) => (
          <li key={p.id} className="panel">
            <div className="flex gap-3">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-pitch-100">
                {p.photo_media_id ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/api/media/${p.photo_media_id}`}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center font-display text-2xl text-pitch-600">
                    {p.name[0]}
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-xl font-semibold">
                  {p.name}{" "}
                  <span className="text-base text-ink-700/50">
                    {p.age ? `· ${p.age}` : ""} #{p.jersey_number ?? "—"}
                  </span>
                </h3>
                <p className="text-sm font-semibold text-ink-700/70">
                  {p.team || "Team TBD"} · {p.position || "Position TBD"}
                </p>
                <ul className="mt-1 list-disc pl-4 text-sm font-semibold text-pitch-800">
                  {p.goals.map((g) => (
                    <li key={g}>{g}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn-ghost !min-h-10 !text-sm" onClick={() => startEdit(p)}>
                Edit
              </button>
              <label className="btn-ghost !min-h-10 !cursor-pointer !text-sm">
                Photo
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => void onPhoto(p.id, e.target.files?.[0] || null)}
                />
              </label>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
