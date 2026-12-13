import { requireParent, privateJson } from "@/lib/auth";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const viewer = await requireParent(request);
  if (viewer instanceof Response) return viewer;
  const form = await request.formData();
  const playerId = String(form.get("player_id") || "");
  const photo = form.get("photo");
  if (!playerId || !(photo instanceof File)) {
    return privateJson({ error: "player_id and photo required" }, 400);
  }
  if (photo.size > 5 * 1024 * 1024) {
    return privateJson({ error: "Photo max 5MB" }, 400);
  }
  const owned = await sql(
    `select id from players where id = $1 and owner_sub = $2`,
    [playerId, viewer.sub],
  );
  if (!owned[0]) return privateJson({ error: "Player not found" }, 404);

  const buf = Buffer.from(await photo.arrayBuffer());
  const media = await sql<{ id: string }>(
    `insert into media_files (owner_sub, player_id, kind, filename, mime_type, byte_size, data)
     values ($1,$2,'photo',$3,$4,$5,$6) returning id`,
    [
      viewer.sub,
      playerId,
      photo.name || "photo.jpg",
      photo.type || "image/jpeg",
      buf.length,
      buf,
    ],
  );
  await sql(
    `update players set photo_media_id = $1, updated_at = now() where id = $2 and owner_sub = $3`,
    [media[0].id, playerId, viewer.sub],
  );
  return privateJson({ photo_media_id: media[0].id }, 201);
}
