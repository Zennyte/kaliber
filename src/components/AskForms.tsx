"use client";
import { t, type Key, type Lang } from "@/lib/i18n";
import { BODIES, FUELS } from "@/lib/stock";
import { Ask } from "./Ask";
import { PhotoPicker } from "./CarPhotos";
export const Question = ({ lang, car, fin }: { lang: Lang; car: string; fin?: { down: number; term: number; text: string } }) => <Ask lang={lang} kind="question" hidden={{ car, down: fin?.down, term: fin?.term }} button={t(lang, "send")}>{(bad, msg) => <label className="field wide"><span>{t(lang, "message")}</span><textarea name="message" rows={3} maxLength={1500} placeholder={t(lang, "ask_ph")} defaultValue={fin?.text} {...bad("message")} />{msg("message")}</label>}</Ask>;
export const Hold = ({ lang, car, hours }: { lang: Lang; car: string; hours: number }) => <Ask lang={lang} kind="hold" hidden={{ car }} button={t(lang, "hold_btn", { n: hours })} />;
export const Alert = ({ lang }: { lang: Lang }) => <Ask lang={lang} kind="alert" needEmail button={t(lang, "alert_btn")} cls="c3">{() => <><label className="field"><span>{t(lang, "alert_make")}</span><input name="make" maxLength={60} placeholder="BMW X5" /></label><label className="field"><span>{t(lang, "body")}</span><select name="body"><option value="">{t(lang, "any")}</option>{BODIES.map((b) => <option key={b} value={b}>{t(lang, ("b_" + b) as Key)}</option>)}</select></label><label className="field"><span>{t(lang, "alert_max")} (€)</span><input name="max" inputMode="numeric" maxLength={9} /></label></>}</Ask>;
export function Sell({ lang, cars }: { lang: Lang; cars: { slug: string; name: string }[] }) {
  const w = (k: Key) => t(lang, k);
  return <Ask lang={lang} kind="tradein" button={w("sell_send")} cls="c3 sell-form">{(bad, msg) => { const inp = (k: string, label: string, a: React.InputHTMLAttributes<HTMLInputElement> = {}) => <label className="field"><span>{label}</span><input name={k} {...a} {...bad(k)} />{msg(k)}</label>; return <><h2 className="wide">{w("sell_car")}</h2>
    {inp("make", w("make"), { placeholder: "Audi", maxLength: 40 })}{inp("model", w("model"), { placeholder: "A6 3.0 TDI", maxLength: 60 })}{inp("year", w("year"), { inputMode: "numeric", placeholder: "2018", maxLength: 4 })}{inp("km", w("km"), { inputMode: "numeric", placeholder: "140 000", maxLength: 9 })}
    <label className="field"><span>{w("fuel")}</span><select name="fuel" defaultValue="diesel">{FUELS.map((x) => <option key={x} value={x}>{w(("f_" + x) as Key)}</option>)}</select></label><label className="field"><span>{w("gearbox")}</span><select name="gearbox"><option value="automatic">{w("g_automatic")}</option><option value="manual">{w("g_manual")}</option></select></label>
    <div className="wide field"><span>{w("sell_photos")}</span><small>{w("sell_hint")}</small><PhotoPicker max={6} label={w("add_photos")} bad={w("photo_bad")} remove={w("remove")} /></div>
    <label className="field wide"><span>{w("sell_cond")}</span><textarea name="message" rows={3} maxLength={1500} placeholder={w("sell_cond_ph")} /></label>{inp("wish", w("sell_wish") + " (€)", { inputMode: "numeric", maxLength: 9 })}
    <label className="field two"><span>{w("sell_for")}</span><select name="car"><option value="">{w("sell_cash")}</option>{cars.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></label><h2 className="wide">{w("q_you")}</h2></>; }}</Ask>;
}
