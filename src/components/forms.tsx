"use client";
import { startTransition, useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
type State = { error?: string; ok?: string } | null;
/** A form whose answer (error or success) appears next to its button. */
export function ActionForm({ action, children, className = "grid gap-4", button, cls = "btn", hidden = {} }: { action: (s: State, fd: FormData) => Promise<State>; children?: React.ReactNode; className?: string; button: string; cls?: string; hidden?: Record<string, string> }) {
  const [s, act, pending] = useActionState(action, null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (s?.ok) form.current?.reset(); }, [s]);
  // sent by hand, because React would otherwise empty the form after every answer, also after a refused one
  const submit = (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => act(fd)); };
  return <form ref={form} action={act} onSubmit={submit} className={className}>{Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}{children}
    <div className="col-span-full flex flex-wrap items-center gap-3"><button className={cls} disabled={pending}>{button}</button>{s?.error && <p role="alert" className="font-semibold text-bad">{s.error}</p>}{s?.ok && <p role="status" className="font-semibold text-ok">{s.ok}</p>}</div></form>;
}
/** A submit button that asks first when the step is hard to undo, and can't be pressed twice. */
export function Go({ children, cls = "btn", ask, name, value }: { children: React.ReactNode; cls?: string; ask?: string; name?: string; value?: string }) {
  const { pending } = useFormStatus();
  return <button className={cls} disabled={pending} name={name} value={value} onClick={(e) => { if (ask && !confirm(ask)) e.preventDefault(); }}>{children}</button>;
}
