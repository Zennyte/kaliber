import "server-only";
import { sql } from "./db";
/** Keeps a photo in the database. The browser has already shrunk it; the first bytes decide what it really is, not its name. */
export async function storeImage(f: unknown): Promise<string | null | "bad"> {
  if (!(f instanceof File) || !f.size) return null;
  const b = Buffer.from(await f.arrayBuffer()), h = b.subarray(0, 12).toString("latin1");
  const mime = h.startsWith("\xff\xd8\xff") ? "image/jpeg" : h.startsWith("\x89PNG") ? "image/png" : h.startsWith("RIFF") && h.endsWith("WEBP") ? "image/webp" : "";
  if (!mime || b.length > 2_000_000) return "bad";
  const [i] = await sql<{ id: string }[]>`insert into kb.images (mime, data) values (${mime}, ${b}) returning id`; return "/photo/" + i.id;
}
