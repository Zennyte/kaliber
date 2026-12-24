import { t, type Lang } from "./i18n";
import { addDays, dayParts } from "./time";
export function dayName(d: string, today: string, lang: Lang, short = false) {
  const p = dayParts(d, lang), date = lang === "de" ? `${p.d}. ${p.m}` : `${p.d} ${p.m}`;
  if (d === today) return short ? t(lang, "today") : `${t(lang, "today")}, ${date}`;
  if (d === addDays(today, 1)) return short ? t(lang, "tomorrow") : `${t(lang, "tomorrow")}, ${date}`;
  const w = p.long[0].toUpperCase() + p.long.slice(1); return short ? w : `${w}, ${date}`;
}
