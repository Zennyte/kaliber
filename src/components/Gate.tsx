import { Logo } from "./Logo";
export const Gate = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
  <main className="grid min-h-dvh place-items-center px-4 py-10" style={{ background: "radial-gradient(60vmax 34vmax at 50% 108%, #0E5A3F, transparent 72%), #0C1110" }}><div className="w-full max-w-sm rounded-xl bg-card p-7 shadow-2xl"><Logo /><h1 className="mb-2 mt-6 text-[21px]">{title}</h1>{hint && <p className="mb-4 text-muted">{hint}</p>}<div className="mt-4">{children}</div></div></main>
);
