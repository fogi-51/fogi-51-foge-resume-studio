"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="auth-page">
    <Link href="/" className="brand auth-brand"><span className="brand-mark">F</span><span>FOGE<span className="brand-light"> STUDIO</span></span></Link>
    <section className="auth-card">
      <div className="eyebrow">WORKSPACE INTERRUPTION</div>
      <h1>That did not go as planned.</h1>
      <p className="auth-lede">Something went wrong while loading this page. Your saved work is not intentionally changed by this error.</p>
      <div className="auth-actions">
        <button className="button button-primary auth-submit" onClick={() => reset()}>Try again ↻</button>
        <Link className="button button-dark auth-submit" href="/dashboard">Back to workspace</Link>
      </div>
    </section>
    <footer className="auth-footer">© {new Date().getFullYear()} FOGE IO · Resume Studio</footer>
  </main>;
}
