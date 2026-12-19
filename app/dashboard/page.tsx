"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { templates } from "@/lib/templates";

type Resume = { id: string; name: string; role: string; updated: string; template: string };
const starter: Resume[] = [];

export default function Dashboard() {
  const [resumes, setResumes] = useState<Resume[]>(starter);
  useEffect(() => { try { const saved = localStorage.getItem("foge-resumes"); if (saved) setResumes(JSON.parse(saved)); } catch {} }, []);
  const createResume = () => { const item = { id: crypto.randomUUID(), name: "Untitled resume", role: "Add your target role", updated: "Just now", template: "atlas" }; const next = [item, ...resumes]; setResumes(next); localStorage.setItem("foge-resumes", JSON.stringify(next)); window.location.href = "/builder?id=" + item.id; };
  return <div className="app-shell">
    <aside className="sidebar"><Link href="/" className="brand side-brand"><span className="brand-mark">F</span><span>FOGE<span className="brand-light"> STUDIO</span></span></Link><div className="side-label">WORKSPACE</div><Link className="side-link active" href="/dashboard"><span>▦</span> Overview</Link><Link className="side-link" href="/templates"><span>▤</span> Resume templates</Link><Link className="side-link" href="/builder"><span>✎</span> Resume builder</Link><div className="side-label side-gap">CAREER TOOLS <small>COMING SOON</small></div><div className="side-link muted"><span>⌕</span> Job tracker</div><div className="side-link muted"><span>✳</span> Interview prep</div><div className="side-link muted"><span>◎</span> Career goals</div><div className="sidebar-bottom"><div className="help-card"><b>Make your next move count.</b><p>Your career workspace is just getting started.</p><Link href="/templates">Browse templates ↗</Link></div><div className="profile-mini"><span>F</span><div><b>FOGE Workspace</b><small>Personal workspace</small></div><i>•••</i></div></div></aside>
    <main className="dashboard-main"><header className="dash-top"><div className="breadcrumb">Workspace <span>/</span> Overview</div><div className="top-right"><span className="status-pill"><i/> All changes saved locally</span><span className="user-avatar">F</span></div></header>
      <section className="dash-content"><div className="welcome-row"><div><div className="eyebrow">YOUR CAREER WORKSPACE</div><h1>Good things start with a plan.</h1><p>Build your story, keep your progress in one place, and move forward with purpose.</p></div><button className="button button-primary" onClick={createResume}>＋ Create resume</button></div>
      <div className="stats-grid"><article className="stat-card"><span>RESUMES CREATED</span><b>{resumes.length.toString().padStart(2,"0")}</b><small>Your career documents</small></article><article className="stat-card"><span>TEMPLATES AVAILABLE</span><b>06</b><small>Distinct visual styles</small></article><article className="stat-card"><span>CAREER WORKSPACE</span><b>01</b><small>One place to get organised</small></article></div>
      <div className="dash-section-head"><div><h2>Your resumes</h2><p>Pick up where you left off.</p></div><Link className="text-link" href="/templates">Explore templates →</Link></div>
      {resumes.length === 0 ? <div className="empty-state"><div className="empty-icon">▤</div><h3>Your next opportunity deserves a great resume.</h3><p>Start with a template. Add your experience. Make it yours.</p><button className="button button-dark" onClick={createResume}>Create your first resume <span>↗</span></button></div> :
        <div className="resume-list">{resumes.map(r => <Link className="resume-row" href={"/builder?id="+r.id} key={r.id}><div className="mini-doc"><b>{r.name.slice(0,1).toUpperCase()}</b><i/><i/><i/></div><div className="resume-info"><b>{r.name}</b><span>{r.role}</span></div><span className="resume-template">{templates.find(t=>t.id===r.template)?.name ?? "Atlas"} template</span><span className="resume-updated">{r.updated}</span><span>↗</span></Link>)}</div>}
      <div className="dash-section-head template-head"><div><h2>A good place to begin</h2><p>Choose a layout that fits the story you want to tell.</p></div><Link className="text-link" href="/templates">View all templates →</Link></div>
      <div className="template-preview-grid">{templates.slice(0,3).map(t=><Link className="template-preview" href="/templates" key={t.id}><div className="template-paper" style={{"--accent":t.accent} as CSSProperties}><div className="paper-title">YOUR NAME</div><div className="paper-subtitle">YOUR PROFESSIONAL TITLE</div><div className="paper-rule"/><i/><i/><i className="short"/><b>EXPERIENCE</b><i/><i/><i className="short"/></div><b>{t.name}</b><span>{t.category} · Resume template</span></Link>)}</div>
      </section>
    </main>
  </div>;
}