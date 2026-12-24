import { getAdmin } from "@/lib/auth";
import { newest } from "@/lib/newest";
export async function GET() { return (await getAdmin()) ? Response.json(await newest(), { headers: { "cache-control": "no-store" } }) : new Response(null, { status: 401 }); }
