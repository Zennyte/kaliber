"use client";
import { startTransition, useActionState } from "react";
import { findBooking } from "@/lib/actions";
import { t, type Lang } from "@/lib/i18n";
export function ManageForm({ lang }: { lang: Lang }) {
  const [state, action, pending] = useActionState(findBooking, null);
  return (
    <form action={action} className="ask panel narrow-form" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }}>
      <input type="hidden" name="lang" value={lang} />
      <label className="field"><span>{t(lang, "code")}</span><input name="ref" required placeholder="ABC-123" autoComplete="off" autoCapitalize="characters" /></label>
      <label className="field"><span>{t(lang, "phone")}</span><input name="phone" type="tel" required autoComplete="tel" /></label>
      <p className="err" role="alert">{state?.error}</p>
      <button className="btn btn-main" disabled={pending}>{t(lang, "find")}</button>
    </form>
  );
}
