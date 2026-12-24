import { ERR, STATUS, type ALang } from "@/lib/words";
const TONE: Record<string, string> = { new: "bg-[#101614] text-[#9FF0C8]", contacted: "bg-[#FBE9C0] text-[#5E3D00]", confirmed: "bg-[#CDE9DB] text-[#0B4A33]", done: "bg-[#E2E4E0] text-[#3D4441]", cancelled: "bg-[#F6D9D5] text-[#842419]", no_show: "bg-[#F6D9D5] text-[#842419]", draft: "bg-[#E2E4E0] text-[#3D4441]", available: "bg-[#CDE9DB] text-[#0B4A33]", reserved: "bg-[#FBE9C0] text-[#5E3D00]", sold: "bg-[#101614] text-white" };
export const Status = ({ s, l }: { s: string; l: ALang }) => <span className={"inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-semibold " + (TONE[s] || "")}>{STATUS[s]?.[l === "en" ? 1 : 0] || s}</span>;
export const H1 = ({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) => <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h1 className="text-[26px]">{children}</h1><div className="flex flex-wrap gap-2">{right}</div></div>;
export const Card = ({ children, className = "", title, id }: { children: React.ReactNode; className?: string; title?: React.ReactNode; id?: string }) => <section id={id} className={"card " + className}>{title && <h2 className="mb-4 text-[22px]">{title}</h2>}{children}</section>;
export function Flash({ sp, l }: { sp: { saved?: string; err?: string }; l: ALang }) {
  const i = l === "en" ? 1 : 0;
  if (sp.err && ERR[sp.err]) return <p role="alert" className="mb-4 rounded-lg bg-[#F6D9D5] px-4 py-3 font-semibold text-[#842419]">{ERR[sp.err][i]}</p>;
  return sp.saved ? <p role="status" className="mb-4 rounded-lg bg-[#CFE8DA] px-4 py-3 font-semibold text-[#164A31]">{["U ruajt.", "Saved."][i]}</p> : null;
}
