"use client";
import { startTransition, useActionState, useEffect, useRef } from "react";
import { sendRequest } from "@/lib/actions";
import { t, type Key, type Lang } from "@/lib/i18n";
type Hidden = Record<string, string | number | undefined>;
/** Contact fields and the send button that every request form shares. What is asked first goes in as children. */
export function Ask({ lang, kind, hidden = {}, button, children, needEmail = false, cls = "", after }: { lang: Lang; kind: "hold" | "question" | "tradein" | "alert"; hidden?: Hidden; button: string; children?: (bad: (k: string) => object, msg: (k: string) => React.ReactNode) => React.ReactNode; needEmail?: boolean; cls?: string; after?: React.ReactNode }) {
  const [state, action, pending] = useActionState(sendRequest, null), f = state?.fields || {}, form = useRef<HTMLFormElement>(null), id = kind + "-";
  const bad = (k: string) => (f[k] ? { "aria-invalid": true, "aria-describedby": id + "e-" + k } : {}), msg = (k: string) => f[k] && <span className="bad" id={id + "e-" + k}>{f[k]}</span>;
  useEffect(() => { if (state?.fields) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); }, [state]);
  const inp = (k: "name" | "phone" | "email", a: React.InputHTMLAttributes<HTMLInputElement>) => <label className="field"><span>{t(lang, k as Key)}{k === "email" && !needEmail && <small> {t(lang, "optional")}</small>}</span><input name={k} {...a} {...bad(k)} />{msg(k)}</label>;
  return <form ref={form} action={action} noValidate className={"ask " + cls} onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }}>
    <input type="hidden" name="lang" value={lang} /><input type="hidden" name="kind" value={kind} />{Object.entries(hidden).filter(([, v]) => v !== undefined).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}<input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hp" />
    {children?.(bad, msg)}{inp("name", { autoComplete: "name", maxLength: 90 })}{inp("phone", { type: "tel", autoComplete: "tel", maxLength: 30, placeholder: "+383 4x xxx xxx" })}{inp("email", { type: "email", autoComplete: "email", maxLength: 120 })}
    <div className="ask-end"><p className="err" role="alert">{state?.error}</p><button className="btn btn-main" disabled={pending}>{pending ? t(lang, "sending") : button}</button>{after}</div></form>;
}
