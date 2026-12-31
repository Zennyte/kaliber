export function Logo({ name = "Kalibër", sub }: { name?: string; sub?: string }) {
  return (
    <span className="logo">
      <svg width="34" height="34" viewBox="0 0 64 64" aria-hidden="true"><path d="M8 6h12v52H8z" fill="currentColor"/><path d="M24 32 44 8h14L37 33l21 25H43z" fill="currentColor"/><path d="M8 20h7M8 28h5M8 36h7M8 44h5" stroke="var(--mark, #1f9c69)" strokeWidth="3"/></svg>
      <span>{name} {sub && <small>{sub}</small>}</span>
    </span>
  );
}
