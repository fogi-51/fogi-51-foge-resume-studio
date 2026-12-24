import Link from "next/link";

export default function BetaPage() {
  return (
    <main className="marketing">
      <header className="marketing-nav wrap">
        <Link href="/" className="brand"><span className="brand-mark">F</span><span>FOGE<span className="brand-light"> RESUME STUDIO</span></span></Link>
        <Link className="text-link" href="/">Back to home</Link>
      </header>
      <section className="features-section wrap">
        <div className="eyebrow">FOGE RESUME STUDIO · PRIVATE BETA</div>
        <h1 style={{fontFamily:"var(--serif)",fontWeight:500,fontSize:"clamp(38px,5vw,56px)",lineHeight:1.1}}>Help us make the next version better.</h1>
        <p className="hero-lede">This is an early testing preview. Some features may change, and we are actively improving the experience.</p>
        <div className="feature-grid">
          <article className="feature-card"><h3>All 24 templates unlocked</h3><p>Use every resume design during beta. Paid subscriptions and checkout are disabled in this preview.</p></article>
          <article className="feature-card"><h3>Use test content only</h3><p>This preview uses shared FOGE account storage. Do not upload confidential, highly sensitive, or private documents. Use sample resume details while testing.</p></article>
          <article className="feature-card"><h3>AI writing is not ready yet</h3><p>The AI writing tool is temporarily unavailable while its server configuration is completed. Resume editing and PDF export remain available.</p></article>
        </div>
        <div style={{marginTop:32,padding:24,background:"#fff",border:"1px solid #e5ebe7",borderRadius:8}}>
          <h2 style={{fontFamily:"var(--serif)",fontWeight:500}}>Send beta feedback</h2>
          <p className="hero-lede">Please include the page, what you tried, what you expected, and what actually happened. Screenshots help.</p>
          <a className="button button-primary" href="mailto:foge.io@ovowpp.online?subject=FOGE%20Resume%20Studio%20Beta%20Feedback">Email feedback ↗</a>
        </div>
      </section>
    </main>
  );
}
