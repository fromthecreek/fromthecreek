import { requireParent } from "@/lib/auth";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const viewer = await requireParent(request);
  if (viewer instanceof Response) return viewer;
  const { id } = await ctx.params;
  const rows = await sql<{ mime_type: string; data: Buffer; filename: string }>(
    `select mime_type, data, filename from media_files where id = $1 and owner_sub = $2`,
    [id, viewer.sub],
  );
  if (!rows[0]) {
    return new Response("Not found", { status: 404 });
  }
  const data = rows[0].data as Buffer | Uint8Array | ArrayBuffer;
  const body = Buffer.isBuffer(data)
    ? data
    : Buffer.from(data instanceof Uint8Array ? data : new Uint8Array(data));
  return new Response(new Uint8Array(body), {
    headers: {
      "content-type": rows[0].mime_type,
      "content-disposition": `inline; filename="${rows[0].filename.replace(/"/g, "")}"`,
      "cache-control": "private, no-store",
    },
  });
}
