import Link from "next/link";
export default function NotFound() {
  return <section className="page"><div className="wrap"><h1>404</h1><p className="sub">Kjo faqe nuk ekziston. · This page doesn&rsquo;t exist. · Diese Seite gibt es nicht.</p><p style={{ marginTop: 24 }}><Link className="btn btn-main" href="/">Kalibër</Link></p></div></section>;
}
