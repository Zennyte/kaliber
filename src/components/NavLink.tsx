"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const p = usePathname(), on = href === "/admin" ? p === href : p === href || p.startsWith(href + "/");
  return <Link href={href} aria-current={on ? "page" : undefined} className={"flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2.5 " + (on ? "bg-white/15 text-white" : "text-white/80 hover:bg-white/10 hover:text-white")}>{children}</Link>;
}
