import { sql } from "@/lib/db";
// Photos stored in the database. Ids never change, so browsers may cache them forever.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  const [img] = await sql<{ mime: string; data: Buffer }[]>`select mime, data from kb.images where id = ${id}`;
  if (!img) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(img.data), { headers: { "content-type": img.mime, "cache-control": "public, max-age=31536000, immutable" } });
}
