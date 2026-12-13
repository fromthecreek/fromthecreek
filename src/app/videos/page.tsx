"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PlayerPicker } from "@/components/PlayerPicker";
import type { Player, VideoFeedback } from "@/lib/types";

type Clip = VideoFeedback & { filename?: string; mime_type?: string };

async function extractFrames(file: File, count = 3): Promise<Blob[]> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.src = url;
  video.muted = true;
  video.playsInline = true;
  await new Promise<void>((resolve, reject) => {
    video.onloadeddata = () => resolve();
    video.onerror = () => reject(new Error("Could not read video"));
  });
  const duration = Math.min(video.duration || 1, 30);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    URL.revokeObjectURL(url);
    return [];
  }
  const frames: Blob[] = [];
  for (let i = 0; i < count; i++) {
    const t = (duration * (i + 1)) / (count + 1);
    video.currentTime = t;
    await new Promise<void>((resolve) => {
      video.onseeked = () => resolve();
    });
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 360;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.7),
    );
    if (blob) frames.push(blob);
  }
  URL.revokeObjectURL(url);
  return frames;
}

export default function VideosPage() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [playerId, setPlayerId] = useState("");
  const [clips, setClips] = useState<Clip[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [latest, setLatest] = useState<Clip | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const loadPlayers = useCallback(async () => {
    const res = await fetch("/api/players", { cache: "no-store" });
    const list = (await res.json()) as Player[];
    setPlayers(list);
    if (!playerId && list[0]) setPlayerId(list[0].id);
  }, [playerId]);

  const loadClips = useCallback(async () => {
    if (!playerId) return;
    const res = await fetch(`/api/videos?playerId=${playerId}`, { cache: "no-store" });
    setClips(await res.json());
  }, [playerId]);

  useEffect(() => {
    void loadPlayers();
  }, [loadPlayers]);

  useEffect(() => {
    void loadClips();
  }, [loadClips]);

  async function upload() {
    if (!file || !playerId) return;
    setBusy(true);
    setError("");
    setLatest(null);
    try {
      const url = URL.createObjectURL(file);
      const probe = document.createElement("video");
      probe.src = url;
      await new Promise<void>((resolve) => {
        probe.onloadedmetadata = () => resolve();
      });
      const duration = probe.duration || 0;
      URL.revokeObjectURL(url);
      if (duration > 30.5) {
        setError("Keep clips under 30 seconds.");
        return;
      }
      const frames = await extractFrames(file);
      const fd = new FormData();
      fd.set("player_id", playerId);
      fd.set("duration_sec", String(duration));
      fd.set("video", file);
      frames.forEach((f, i) => fd.set(`frame_${i}`, f, `frame_${i}.jpg`));
      const res = await fetch("/api/videos", { method: "POST", body: fd });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Upload failed");
      }
      const data = (await res.json()) as Clip;
      setLatest(data);
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      await loadClips();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="space-y-5">
      <header>
        <h1 className="font-display text-3xl font-semibold text-pitch-800">Video tips</h1>
        <p className="mt-1 font-semibold text-ink-700/70">
          Private clips under 30s · positive tips · one drill.
        </p>
      </header>

      <PlayerPicker players={players} value={playerId} onChange={setPlayerId} />

      <section className="panel space-y-3">
        <label className="btn-ghost w-full cursor-pointer">
          {file ? file.name : "Choose a short clip"}
          <input
            ref={inputRef}
            type="file"
            accept="video/*"
            capture="environment"
            className="hidden"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
        </label>
        <button
          type="button"
          className="btn-primary w-full"
          disabled={!file || busy}
          onClick={() => void upload()}
        >
          {busy ? "Watching & coaching…" : "Upload & get tips"}
        </button>
        {error && <p className="text-sm font-bold text-red-700">{error}</p>}
        <p className="text-xs font-semibold text-ink-700/60">
          Clips stay in your private app database. AI tips use OPENAI_API_KEY when set; otherwise
          friendly sample tips.
        </p>
      </section>

      {latest && (
        <section className="panel space-y-3 border-2 border-sun-400/60">
          <h2 className="font-display text-xl font-semibold text-sun-600">Fresh tips!</h2>
          <ul className="space-y-2">
            {(latest.tips || []).map((t) => (
              <li key={t} className="rounded-2xl bg-pitch-50 px-3 py-2 text-sm font-bold">
                {t}
              </li>
            ))}
          </ul>
          {latest.drill && (
            <p className="rounded-2xl bg-sky-500/10 px-3 py-2 text-sm font-bold text-sky-600">
              Try this: {latest.drill}
            </p>
          )}
          <video
            className="w-full rounded-2xl"
            controls
            playsInline
            src={`/api/media/${latest.media_id}`}
          />
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">Timeline</h2>
        {clips.length === 0 && (
          <p className="panel text-sm text-ink-700/60">No clips yet for this player.</p>
        )}
        {clips.map((c) => (
          <article key={c.id} className="panel space-y-2">
            <p className="text-xs font-bold uppercase text-pitch-700/70">
              {new Date(c.created_at).toLocaleString()} · {c.source}
            </p>
            <ul className="space-y-1 text-sm font-semibold">
              {(Array.isArray(c.tips) ? c.tips : []).map((t) => (
                <li key={t}>• {t}</li>
              ))}
            </ul>
            {c.drill && <p className="text-sm font-bold text-sky-600">Drill: {c.drill}</p>}
            <video className="w-full rounded-2xl" controls playsInline src={`/api/media/${c.media_id}`} />
          </article>
        ))}
      </section>
    </main>
  );
}
