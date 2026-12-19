"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, type CSSProperties } from "react";
import { templates } from "@/lib/templates";

type FormData = {
  name: string; title: string; email: string; phone: string; location: string;
  summary: string; experience: string; education: string; skills: string;
};
type ResumeRecord = {
  id: string; name: string; role: string; updated: string; template: string; data: FormData;
};
const STORAGE_KEY = "foge-resumes";
const blank: FormData = {
  name: "", title: "", email: "", phone: "", location: "",
  summary: "", experience: "", education: "", skills: ""
};
function readResumes(): ResumeRecord[] {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}

function BuilderContent() {
  const params = useSearchParams();
  const router = useRouter();
  const [form, setForm] = useState<FormData>(blank);
  const [template, setTemplate] = useState(params.get("template") || "atlas");
  const [resumeId, setResumeId] = useState<string | null>(params.get("id"));
  const [hydrated, setHydrated] = useState(false);
  const [saveState, setSaveState] = useState("Not saved yet");
  const [showDelete, setShowDelete] = useState(false);

  useEffect(() => {
    const id = params.get("id");
    setResumeId(id);
    setTemplate(params.get("template") || "atlas");
    if (id) {
      const existing = readResumes().find(item => item.id === id);
      if (existing?.data) setForm({ ...blank, ...existing.data });
      else setForm(blank);
    } else {
      setForm(blank);
    }
    setHydrated(true);
  }, [params]);

  useEffect(() => {
    if (!hydrated) return;
    const hasContent = Object.values(form).some(value => value.trim().length > 0);
    if (!hasContent) return;
    setSaveState("Saving…");
    const timeout = window.setTimeout(() => {
      try {
        const id = resumeId || crypto.randomUUID();
        const all = readResumes();
        const current: ResumeRecord = {
          id,
          name: (form.name.trim() || "Untitled resume") + (form.name.trim() ? " · Resume" : ""),
          role: form.title.trim() || "Add your target role",
          updated: new Date().toLocaleString(),
          template,
          data: form
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify([current, ...all.filter(item => item.id !== id)]));
        if (!resumeId) {
          setResumeId(id);
          router.replace("/builder?id=" + id + "&template=" + template, { scroll: false });
        }
        setSaveState("Saved on this device");
      } catch {
        setSaveState("Could not save. Check browser storage.");
      }
    }, 650);
    return () => window.clearTimeout(timeout);
  }, [form, template, hydrated, resumeId, router]);

  const active = useMemo(() => templates.find(item => item.id === template) || templates[0], [template]);
  const update = (key: keyof FormData, value: string) => setForm(current => ({ ...current, [key]: value }));
  const removeResume = () => {
    if (!resumeId) { router.push("/dashboard"); return; }
    const remaining = readResumes().filter(item => item.id !== resumeId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining));
    router.push("/dashboard");
  };
  const sections = [
    { key: "summary" as const, title: "PROFILE", value: form.summary },
    { key: "experience" as const, title: "EXPERIENCE", value: form.experience },
    { key: "education" as const, title: "EDUCATION", value: form.education },
    { key: "skills" as const, title: "SKILLS", value: form.skills }
  ];

  return <div className="builder-shell">
    <header className="builder-top">
      <Link href="/dashboard" className="brand"><span className="brand-mark">F</span><span>FOGE<span className="brand-light"> STUDIO</span></span></Link>
      <div className="builder-center"><span>Resume builder</span><i>/</i><b>{form.name || "Untitled resume"}</b></div>
      <div className="builder-actions">
        <span className="save-state" aria-live="polite">{saveState}</span>
        <button className="button button-outline small-button" onClick={() => window.print()}>↓ Export PDF</button>
        <Link className="button button-primary small-button" href="/dashboard">Done</Link>
      </div>
    </header>
    <div className="builder-layout">
      <aside className="editor-panel">
        <div className="editor-heading"><div className="eyebrow">YOUR CONTENT</div><h2>Tell your story.</h2><p>Your changes save automatically on this device. Cloud sync will be added with accounts.</p></div>
        <div className="editor-section-title">01 <b>CONTACT DETAILS</b></div>
        <label>Full name<input autoComplete="name" value={form.name} onChange={e => update("name", e.target.value)} placeholder="e.g. Alex Morgan"/></label>
        <label>Professional title<input value={form.title} onChange={e => update("title", e.target.value)} placeholder="e.g. Product Designer"/></label>
        <div className="input-two">
          <label>Email<input type="email" autoComplete="email" value={form.email} onChange={e => update("email", e.target.value)} placeholder="you@example.com"/></label>
          <label>Phone<input type="tel" autoComplete="tel" value={form.phone} onChange={e => update("phone", e.target.value)} placeholder="+1 555 000 0000"/></label>
        </div>
        <label>Location<input autoComplete="address-level2" value={form.location} onChange={e => update("location", e.target.value)} placeholder="City, Country"/></label>
        <div className="editor-section-title">02 <b>YOUR EXPERIENCE</b></div>
        <label>Professional summary<textarea rows={5} maxLength={900} value={form.summary} onChange={e => update("summary", e.target.value)} placeholder="Write 2–4 sentences about your experience, strengths and the value you bring."/></label>
        <span className="field-count">{form.summary.length}/900</span>
        <label>Work experience<textarea rows={8} value={form.experience} onChange={e => update("experience", e.target.value)} placeholder={"Job title · Company\n2022 — Present\nDescribe your impact, responsibilities and measurable results."}/></label>
        <label>Education<textarea rows={5} value={form.education} onChange={e => update("education", e.target.value)} placeholder={"Degree · Institution\nGraduation year\nRelevant details (optional)."}/></label>
        <label>Skills<textarea rows={4} value={form.skills} onChange={e => update("skills", e.target.value)} placeholder="Add skills separated by commas."/></label>
        <div className="editor-section-title">03 <b>DESIGN</b></div>
        <label>Resume template<select value={template} onChange={e => setTemplate(e.target.value)}>{templates.map(item => <option value={item.id} key={item.id}>{item.name} · {item.category}</option>)}</select></label>
        <div className="editor-bottom-actions"><button className="button button-dark full-button" onClick={() => window.print()}>Export / Print resume ↗</button>{resumeId && <button className="delete-resume" onClick={() => setShowDelete(true)}>Delete this resume</button>}</div>
        <p className="local-note">Drafts currently stay in this browser only. Sign-in and secure cloud backup are planned for a later phase.</p>
      </aside>
      <main className="preview-panel">
        <div className="preview-toolbar"><span>LIVE PREVIEW</span><span>A4 · {active.name} layout</span></div>
        <article className={"resume-live template-" + template} style={{ "--accent": active.accent } as CSSProperties}>
          <div className="live-header">
            <h1>{form.name || "Your Name"}</h1><h2>{form.title || "Professional Title"}</h2>
            <p>{[form.location, form.email, form.phone].filter(Boolean).join("　·　") || "City · email@example.com · phone"}</p>
          </div>
          {sections.map(section => section.value.trim() && <section key={section.key}><h3>{section.title}</h3><p className={section.key === "experience" || section.key === "education" ? "preserve-lines" : ""}>{section.value}</p></section>)}
          {!sections.some(section => section.value.trim()) && <div className="preview-empty"><span>✦</span><b>Your resume takes shape here.</b><p>Start adding your details in the editor. Your preview updates as you type.</p></div>}
          <div className="resume-footer-mark">FOGE RESUME STUDIO</div>
        </article>
      </main>
    </div>
    {showDelete && <div className="modal-backdrop" role="presentation"><div className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="delete-title"><h3 id="delete-title">Delete this resume?</h3><p>This removes the saved draft from this browser. This cannot be undone.</p><div><button className="button button-outline" onClick={() => setShowDelete(false)}>Keep resume</button><button className="button button-danger" onClick={removeResume}>Delete permanently</button></div></div></div>}
  </div>;
}
export default function BuilderPage() {
  return <Suspense fallback={<div className="loading-screen">Opening your studio…</div>}><BuilderContent/></Suspense>;
}
