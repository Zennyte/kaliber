// All times are Kosovo local time (Europe/Belgrade zone, same rules as Prishtina).
export const TZ = "Europe/Belgrade";

export function offsetMinutes(at: Date) {
  const v = new Intl.DateTimeFormat("en-US", { timeZone: TZ, timeZoneName: "longOffset" }).formatToParts(at).find((p) => p.type === "timeZoneName")?.value || "GMT+01:00";
  const m = v.match(/GMT([+-])(\d{2}):?(\d{2})?/);
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0)) : 60;
}
/** "2027-03-01" + "10:00" in Kosovo -> the instant */
export function kosovoTime(date: string, time: string): Date | null {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const guess = new Date(`${date}T${time}:00Z`);
  if (isNaN(guess.getTime()) || guess.toISOString().slice(0, 10) !== date) return null; // e.g. 31 February
  const off = offsetMinutes(guess), d = new Date(guess.getTime() - off * 60000), off2 = offsetMinutes(d);
  return off2 === off ? d : new Date(guess.getTime() - off2 * 60000);
}
/** the instant -> { d: "2027-03-01", t: "10:00" } in Kosovo */
export function localParts(at: Date) {
  const s = new Date(at.getTime() + offsetMinutes(at) * 60000).toISOString();
  return { d: s.slice(0, 10), t: s.slice(11, 16) };
}
export const addDays = (day: string, n: number) => new Date(Date.parse(day + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
export const kosovoDay = (plus = 0) => addDays(localParts(new Date()).d, plus);

// Browsers and servers do not all carry Albanian date words, so months and weekdays are written here.
const MONTHS = { sq: "jan shk mar pri maj qer kor gsh sht tet nën dhj", en: "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec", de: "Jan. Feb. März Apr. Mai Juni Juli Aug. Sep. Okt. Nov. Dez." };
const WEEK = { sq: "die hën mar mër enj pre sht", en: "Sun Mon Tue Wed Thu Fri Sat", de: "So Mo Di Mi Do Fr Sa" };
type FL = keyof typeof MONTHS;
export function fmtDate(at: Date, l: FL, year = false) {
  const [y, m, d] = localParts(at).d.split("-").map(Number);
  return `${d}${l === "de" ? "." : ""} ${MONTHS[l].split(" ")[m - 1]}${year ? " " + y : ""}`;
}
export function fmtDateTime(at: Date, l: FL) {
  const p = localParts(at), wd = new Date(p.d + "T00:00:00Z").getUTCDay();
  return `${WEEK[l].split(" ")[wd]} ${fmtDate(at, l, true)}, ${p.t}`;
}
export const timesBetween = (from: string, to: string) =>
  Array.from({ length: 48 }, (_, i) => `${String(i >> 1).padStart(2, "0")}:${i % 2 ? "30" : "00"}`).filter((t) => t >= from && t <= to);

const LONG = { sq: "e diel,e hënë,e martë,e mërkurë,e enjte,e premte,e shtunë", en: "Sunday,Monday,Tuesday,Wednesday,Thursday,Friday,Saturday", de: "Sonntag,Montag,Dienstag,Mittwoch,Donnerstag,Freitag,Samstag" };
export const weekday = (n: number, l: FL) => LONG[l].split(",")[n];
export const dayParts = (day: string, l: FL) => { const d = new Date(day + "T00:00:00Z"); return { wd: WEEK[l].split(" ")[d.getUTCDay()], d: d.getUTCDate(), m: MONTHS[l].split(" ")[d.getUTCMonth()], long: weekday(d.getUTCDay(), l) }; };
