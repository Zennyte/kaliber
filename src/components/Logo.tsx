/** The mark is a brake caliper gripping its disc. */
export function Logo({ name = "Kalibër", sub }: { name?: string; sub?: string }) {
  return <span className="logo"><svg width="30" height="30" viewBox="0 0 30 30" fill="none" aria-hidden="true"><circle cx="14" cy="15" r="11.5" stroke="currentColor" strokeWidth="1.8" /><circle cx="14" cy="15" r="4" stroke="currentColor" strokeWidth="1.8" /><path d="M20.500 4.800a12.500 12.500 0 0 1 0 20.400l-3-4.200a7.300 7.300 0 0 0 0-12z" fill="var(--mark, #0E7A54)" /></svg><span>{name}{sub && <small>{sub}</small>}</span></span>;
}
