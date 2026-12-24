"use client";
import { useState } from "react";
export function PasswordInput({ label, show, hide, ...a }: { label: string; show: string; hide: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const [on, setOn] = useState(false);
  return <div className="field"><label htmlFor={"pw-" + a.name}>{label}</label><span className="relative block"><input id={"pw-" + a.name} type={on ? "text" : "password"} required className="input !pr-24" {...a} /><button type="button" className="absolute inset-y-0 right-1 px-3 text-[14px] font-semibold text-sea" aria-pressed={on} onClick={() => setOn(!on)}>{on ? hide : show}</button></span></div>;
}
