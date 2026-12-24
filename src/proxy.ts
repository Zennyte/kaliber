import { NextResponse, type NextRequest } from "next/server";

// "/" goes to the visitor's language; everything else passes through. Admin pages check the session themselves.
export function proxy(req: NextRequest) {
  if (req.nextUrl.pathname === "/") {
    const al = (req.headers.get("accept-language") || "").toLowerCase();
    const lang = al.startsWith("de") ? "de" : al.startsWith("en") ? "en" : al.includes("sq") ? "sq" : al ? "en" : "sq";
    return NextResponse.redirect(new URL("/" + lang, req.url));
  }
  // let admin pages know their own path (used by the language switch to come back to the same page)
  const h = new Headers(req.headers);
  h.set("x-pathname", req.nextUrl.pathname);
  return NextResponse.next({ request: { headers: h } });
}
export const config = { matcher: ["/", "/admin/:path*"] };
