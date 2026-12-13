import { requireParent, privateJson } from "@/lib/auth";
import { sql } from "@/lib/db";
import { analyzeSoccerClip } from "@/lib/vision";
import type { VideoFeedback } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_VIDEO_BYTES = 25 * 1024 * 1024; // ~25MB for short clips
const MAX_SECONDS = 30;

export async function GET(request: Request) {
  const viewer = await requireParent(request);
  if (viewer instanceof Response) return viewer;
  const playerId = new URL(request.url).searchParams.get("playerId");
  if (!playerId) return privateJson({ error: "playerId required" }, 400);
  const rows = await sql<VideoFeedback & { filename: string; mime_type: string }>(
    `select vf.*, m.filename, m.mime_type
     from video_feedback vf
     join media_files m on m.id = vf.media_id
     where vf.player_id = $1 and vf.owner_sub = $2
     order by vf.created_at desc`,
    [playerId, viewer.sub],
  );
  return privateJson(
    rows.map((r) => ({
      ...r,
      tips: typeof r.tips === "string" ? JSON.parse(r.tips as unknown as string) : r.tips,
    })),
  );
}

export async function POST(request: Request) {
  const viewer = await requireParent(request);
  if (viewer instanceof Response) return viewer;

  const form = await request.formData();
  const playerId = String(form.get("player_id") || "");
  const durationSec = Number(form.get("duration_sec") || 0);
  const video = form.get("video");
  if (!playerId || !(video instanceof File)) {
    return privateJson({ error: "player_id and video required" }, 400);
  }
  if (durationSec > MAX_SECONDS) {
    return privateJson({ error: "Clip must be 30 seconds or less" }, 400);
  }
  if (video.size > MAX_VIDEO_BYTES) {
    return privateJson({ error: "Video too large (max 25MB)" }, 400);
  }

  const owned = await sql<{ name: string }>(
    `select name from players where id = $1 and owner_sub = $2`,
    [playerId, viewer.sub],
  );
  if (!owned[0]) return privateJson({ error: "Player not found" }, 404);

  const videoBuf = Buffer.from(await video.arrayBuffer());
  const mediaRows = await sql<{ id: string }>(
    `insert into media_files (owner_sub, player_id, kind, filename, mime_type, byte_size, data)
     values ($1,$2,'video',$3,$4,$5,$6) returning id`,
    [
      viewer.sub,
      playerId,
      video.name || "clip.mp4",
      video.type || "video/mp4",
      videoBuf.length,
      videoBuf,
    ],
  );

  const framesBase64: string[] = [];
  const mimeTypes: string[] = [];
  for (let i = 0; i < 3; i++) {
    const frame = form.get(`frame_${i}`);
    if (!(frame instanceof File)) continue;
    const buf = Buffer.from(await frame.arrayBuffer());
    framesBase64.push(buf.toString("base64"));
    mimeTypes.push(frame.type || "image/jpeg");
  }

  const analysis = await analyzeSoccerClip({
    playerName: owned[0].name,
    framesBase64,
    mimeTypes,
  });

  const feedback = await sql<VideoFeedback>(
    `insert into video_feedback (owner_sub, player_id, media_id, tips, drill, source)
     values ($1,$2,$3,$4,$5,$6) returning *`,
    [
      viewer.sub,
      playerId,
      mediaRows[0].id,
      JSON.stringify(analysis.tips),
      analysis.drill,
      analysis.source,
    ],
  );

  const row = feedback[0];
  return privateJson(
    {
      ...row,
      tips: analysis.tips,
      drill: analysis.drill,
      source: analysis.source,
      media_id: mediaRows[0].id,
    },
    201,
  );
}
