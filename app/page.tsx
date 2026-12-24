"use client";

import Link from "next/link";
import { useState } from "react";
import PricingSection from "@/components/pricing-section";

const features = [
  ["01", "Resumes that get noticed", "Build clear, polished documents designed for real hiring workflows."],
  ["02", "AI, with your voice intact", "Improve summaries and experience bullets without losing what makes your work yours."],
  ["03", "A career workspace", "Keep applications, interview preparation and career goals in one organised place."]
];

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  return <main className="marketing">
    <header className="marketing-nav wrap">
      <Link href="/" className="brand"><span className="brand-mark">F</span><span>FOGE<span className="brand-light"> RESUME STUDIO</span></span></Link>
      <button type="button" className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation" aria-expanded={menuOpen} aria-controls="primary-navigation">☰</button>
      <nav id="primary-navigation" className={menuOpen ? "nav-links open" : "nav-links"}>
        <a href="#features">Features</a><Link href="/templates">Templates</Link><a href="#pricing">Pricing</a><a href="#platform">Career platform</a>
        <Link className="button button-dark nav-cta" href="/dashboard">Open Studio <span>↗</span></Link>
      </nav>
    </header>
    <section className="hero wrap">
      <div className="hero-copy">
        <div className="eyebrow"><span className="pulse-dot" /> YOUR NEXT CHAPTER STARTS HERE</div>
        <h1>Your work deserves<br/><em>a better story.</em></h1>
        <p className="hero-lede">Build a resume that feels like you. Make your experience easier to understand, your strengths harder to miss, and your next move easier to plan.</p>
        <div className="hero-actions"><Link className="button button-primary" href="/dashboard">Create your resume <span>↗</span></Link><Link className="text-link" href="/templates">Explore templates <span>→</span></Link></div>
        <div className="hero-proof"><div className="avatar-stack"><i>F</i><i>R</i><i>✦</i></div><span>One workspace for your next career move.</span></div>
      </div>
      <div className="hero-art" aria-label="Resume preview illustration">
        <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
        <div className="resume-sheet">
          <div className="sheet-top"><span>FOGE / CAREER DOCUMENT</span><span>01 — 02</span></div>
          <div className="sheet-name">Alex Morgan</div><div className="sheet-role">PRODUCT DESIGNER · NEW YORK</div>
          <div className="sheet-rule" />
          <div className="sheet-section">PROFILE</div><div className="sheet-lines"><i/><i/><i className="short"/></div>
          <div className="sheet-section">EXPERIENCE</div><div className="sheet-entry"><b>Senior Product Designer</b><small>Northstar Studio · 2022 — Present</small></div><div className="sheet-lines"><i/><i/><i className="short"/></div>
          <div className="sheet-entry"><b>Product Designer</b><small>Fieldwork · 2019 — 2022</small></div><div className="sheet-lines"><i/><i className="short"/></div>
          <div className="sheet-section">SELECTED SKILLS</div><div className="skill-pills"><i>Strategy</i><i>Research</i><i>Prototyping</i></div>
        </div>
        <div className="floating-note note-top"><span>✦</span><div><b>Clear, confident.</b><small>Your story, sharpened.</small></div></div>
        <div className="floating-note note-bottom"><span className="note-check">✓</span><div><b>ATS-friendly</b><small>Built for readability.</small></div></div>
        <div className="art-caption">A more thoughtful way to move forward.</div>
      </div>
    </section>
    <section className="trust-strip"><div className="wrap trust-inner"><span>YOUR CAREER, WITH MORE CLARITY</span><b>RESUME</b><b>GROWTH</b><b>OPPORTUNITY</b><b>CONFIDENCE</b></div></section>
    <section className="features-section wrap" id="features">
      <div className="section-heading"><div><div className="eyebrow">THE STUDIO</div><h2>Everything starts<br/>with a stronger story.</h2></div><p>Less wrestling with formatting. More time showing what you can actually do.</p></div>
      <div className="feature-grid">{features.map(([n, title, body]) => <article className="feature-card" key={n}><span className="feature-number">{n}</span><div className="feature-icon">{n === "01" ? "▤" : n === "02" ? "✳" : "↗"}</div><h3>{title}</h3><p>{body}</p></article>)}</div>
    </section>
    <PricingSection />
    <section className="platform-band" id="platform"><div className="wrap platform-inner"><div><div className="eyebrow light">BEYOND THE RESUME</div><h2>Your career is bigger<br/>than one document.</h2><p>FOGE grows with you: organise applications, prepare for interviews and make your next move with a plan.</p><Link className="button button-white" href="/dashboard">Explore your workspace <span>↗</span></Link></div><div className="platform-list"><div><span>01</span><b>Job application tracker</b><i>Organise roles, stages and follow-ups</i></div><div><span>02</span><b>Interview preparation</b><i>Plan sessions and build a reusable answer bank</i></div><div><span>03</span><b>Career goals & insights</b><i>Track milestones and personal reminders</i></div></div></div></section>
    <footer className="marketing-footer wrap"><Link href="/" className="brand"><span className="brand-mark">F</span><span>FOGE<span className="brand-light"> RESUME STUDIO</span></span></Link><span>Thoughtfully built for what comes next.</span><Link href="/beta" className="text-link">Beta testing notes</Link><span>© 2026 FOGE IO</span></footer>
  </main>;
}