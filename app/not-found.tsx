import Link from "next/link";

export default function NotFoundPage() {
  return <main className="auth-page">
    <Link href="/" className="brand auth-brand"><span className="brand-mark">F</span><span>FOGE<span className="brand-light"> STUDIO</span></span></Link>
    <section className="auth-card">
      <div className="eyebrow">404 · PAGE NOT FOUND</div>
      <h1>This page has moved on.</h1>
      <p className="auth-lede">The link may be outdated, or the page may no longer exist.</p>
      <Link className="button button-primary auth-submit" href="/">Return to FOGE Studio ↗</Link>
    </section>
    <footer className="auth-footer">© {new Date().getFullYear()} FOGE IO · Resume Studio</footer>
  </main>;
}
