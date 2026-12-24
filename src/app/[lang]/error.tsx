"use client";
import { useParams } from "next/navigation";
import { isLang, t } from "@/lib/i18n";
export default function Err({ reset }: { reset: () => void }) {
  const p = String(useParams().lang), l = isLang(p) ? p : "sq";
  return <section className="page"><div className="wrap"><h1>{t(l, "err_title")}</h1><p className="sub">{t(l, "err_sub")}</p><p style={{ marginTop: 24 }}><button className="btn btn-main" onClick={() => reset()}>{t(l, "retry")}</button></p></div></section>;
}
