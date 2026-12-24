/**
 * Cleans up the pasted database address: quotes and spaces around it, the [brackets] Supabase shows around the password,
 * and password characters such as # / ? @ that would otherwise break the address. Extra ?options are dropped.
 * @param {string} raw
 */
export function dbUrl(raw) {
  const s = raw.trim().replace(/^["']|["']$/g, "").trim();
  const m = s.match(/^(postgres(?:ql)?:\/\/)([^:/@]+):(.*)@([^@/]+(?:\/[^?]*)?)(?:\?.*)?$/);
  if (!m) return s;
  let pw = m[3].replace(/^\[(.*)\]$/, "$1");
  try { pw = decodeURIComponent(pw); } catch { /* a plain % in the password */ }
  return `${m[1]}${m[2]}:${encodeURIComponent(pw)}@${m[4]}`;
}
