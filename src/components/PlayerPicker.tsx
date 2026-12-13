"use client";

import type { Player } from "@/lib/types";

export function PlayerPicker({
  players,
  value,
  onChange,
}: {
  players: Player[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {players.map((p) => {
        const active = p.id === value;
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => onChange(p.id)}
            className={`min-h-12 shrink-0 rounded-2xl px-4 text-base font-bold ${
              active
                ? "bg-pitch-600 text-white shadow-soft"
                : "bg-white/80 text-pitch-800 ring-1 ring-pitch-200"
            }`}
          >
            {p.name}
          </button>
        );
      })}
    </div>
  );
}
