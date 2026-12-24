// Shapes and sums used by both the server and the browser. No secrets here: owner-only fields never enter Car.
export type Body = "coupe" | "sedan" | "suv" | "wagon" | "cabrio" | "hatch" | "van";
export type Check = { s: "ok" | "note" | "fixed"; n?: string };
export type Car = {
  id: number; slug: string; make: string; model: string; gen: string; year: number; km: number; body: Body; fuel: string; gearbox: string; gear_note: string; drive: string; hp: number; acc: number | null; engine: string; seats: number; owners: number;
  color_sq: string; color_en: string; color_de: string; service_sq: string; service_en: string; service_de: string; desc_sq: string; desc_en: string; desc_de: string;
  equipment: string; checks: Record<string, Check>; price: number; old_price: number | null; warranty: number; status: "available" | "reserved" | "sold" | "draft"; featured: boolean; photos: string[]; fresh: boolean;
};
export const BODIES: Body[] = ["coupe", "sedan", "suv", "wagon", "cabrio", "hatch", "van"];
export const FUELS = ["petrol", "diesel", "hybrid", "electric"];
export const EQUIPMENT = ["leather", "sportseats", "heated", "nav", "camera", "led", "hud", "cruise", "keyless", "sportexhaust", "ceramic", "carbon", "airsusp", "pano", "towbar"];
export const CHECKS = ["paper", "body", "paint", "engine", "gearbox", "brakes", "suspension", "electrics", "tyres", "interior"];
export type Finance = { apr: number; downMin: number; downMax: number; down: number; termMin: number; termMax: number; term: number };
/** Equal monthly payments on what is left after the down payment. */
export function monthly(price: number, f: Finance, down = f.down, term = f.term) {
  const p = price * (1 - down / 100), r = f.apr / 1200; return Math.round(r ? (p * r) / (1 - Math.pow(1 + r, -term)) : p / term);
}
export const title = (c: { make: string; model: string }) => `${c.make} ${c.model}`;
export const isPhoto = (u: string) => u.startsWith("/photo/");
