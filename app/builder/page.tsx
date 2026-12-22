"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, type CSSProperties } from "react";
import { templates } from "@/lib/templates";
import { createClient } from "@/lib/supabase/client";
import { getVisibleLocalResumes, removeLocalResume, upsertLocalResume } from "@/lib/resume-sync";

type FormData = {
  name: string; title: string; email: string; phone: string; location: string;
  summary: string; experience: string; education: string; skills: string;
  experienceEntries: string[]; educationEntries: string[];
};
type ResumeVersion = { id: string; name: string; target_role: string; content: string; created_at: string };
type ResumeRecord = {
  id: string; name: string; role: string; updated: string; template: string; data: FormData;
  sectionOrder?: string[]; hiddenSections?: string[]; ownerId?: string | null;
};
const SECTION_ORDER = ["summary", "experience", "education", "skills"];
const SECTION_LABELS: Record<string, string> = { summary: "Profile", experience: "Experience", education: "Education", skills: "Skills" };
const STORAGE_KEY = "foge-resumes";
const blank: FormData = {
  name: "", title: "", email: "", phone: "", location: "",
  summary: "", experience: "", education: "", skills: "",
  experienceEntries: [""], educationEntries: ["" ]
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
  const [allowedTemplateIds, setAllowedTemplateIds] = useState<string[] | null>(null);
  const [entitlementNotice, setEntitlementNotice] = useState("");
  const [resumeId, setResumeId] = useState<string | null>(params.get("id"));
  const [hydrated, setHydrated] = useState(false);
  const [saveState, setSaveState] = useState("Not saved yet");
  const [showDelete, setShowDelete] = useState(false);
  const [sectionOrder, setSectionOrder] = useState<string[]>(SECTION_ORDER);
  const [hiddenSections, setHiddenSections] = useState<string[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [versions, setVersions] = useState<ResumeVersion[]>([]);
  const [versionBusy, setVersionBusy] = useState(false);
  const [versionMessage, setVersionMessage] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/subscription/entitlement", { cache: "no-store" })
      .then(async response => response.ok ? response.json() : null)
      .then(data => {
        if (!active) return;
        if (data?.allowedTemplateIds) setAllowedTemplateIds(data.allowedTemplateIds);
        else setAllowedTemplateIds(templates.filter(item => item.minTier === "free").map(item => item.id));
      })
      .catch(() => { if (active) setAllowedTemplateIds(templates.filter(item => item.minTier === "free").map(item => item.id)); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (allowedTemplateIds && !allowedTemplateIds.includes(template)) {
      setTemplate("atlas");
      setEntitlementNotice("This template requires an upgrade. Switched to the free Atlas template.");
    }
  }, [allowedTemplateIds, template]);

  useEffect(() => {
    let active = true;
    const loadResume = async () => {
      setHydrated(false);
      setUserId(null);
      const id = params.get("id");
      setResumeId(id);
      setTemplate(params.get("template") || "atlas");
      let loaded = false;
      let resolvedUserId: string | null = null;
      try {
        const supabase = createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        resolvedUserId = user?.id || null;
        if (user) {
          setUserId(user.id);
          if (id) {
            const { data, error } = await supabase.from("resumes")
              .select("id,name,target_role,template,data,section_order,hidden_sections")
              .eq("id", id).eq("user_id", user.id).maybeSingle();
            if (error) throw error;
            if (data) {
              const saved = (data.data || {}) as Partial<FormData>;
              if (active) {
                setForm({
                  ...blank, ...saved,
                  experienceEntries: saved.experienceEntries?.length ? saved.experienceEntries : (saved.experience ? [saved.experience] : [""]),
                  educationEntries: saved.educationEntries?.length ? saved.educationEntries : (saved.education ? [saved.education] : [""])
                });
                setTemplate(data.template || "atlas");
                const order = Array.isArray(data.section_order) ? data.section_order as string[] : SECTION_ORDER;
                setSectionOrder([...SECTION_ORDER.filter(key => order.includes(key)), ...SECTION_ORDER.filter(key => !order.includes(key))]);
                setHiddenSections(Array.isArray(data.hidden_sections) ? (data.hidden_sections as string[]).filter(key => SECTION_ORDER.includes(key)) : []);
              }
              loaded = true;
            }
          }
        }
      } catch {
        setSaveState("Cloud connection unavailable");
      }
      if (!loaded && active) {
        if (id) {
          const existing = getVisibleLocalResumes(readResumes(), resolvedUserId).find(item => item.id === id);
          if (existing?.data) {
            const saved = existing.data as FormData;
            setForm({
              ...blank, ...saved,
              experienceEntries: saved.experienceEntries?.length ? saved.experienceEntries : (saved.experience ? [saved.experience] : [""]),
              educationEntries: saved.educationEntries?.length ? saved.educationEntries : (saved.education ? [saved.education] : [""])
            });
            setTemplate(existing.template || params.get("template") || "atlas");
            const order = existing.sectionOrder || SECTION_ORDER;
            setSectionOrder([...SECTION_ORDER.filter(key => order.includes(key)), ...SECTION_ORDER.filter(key => !order.includes(key))]);
            setHiddenSections(existing.hiddenSections || []);
          } else {
            setForm(blank); setSectionOrder(SECTION_ORDER); setHiddenSections([]);
          }
        } else {
          setForm(blank); setSectionOrder(SECTION_ORDER); setHiddenSections([]);
        }
      }
      if (active) setHydrated(true);
    };
    void loadResume();
    return () => { active = false; };
  }, [params]);

  useEffect(() => {
    if (!hydrated) return;
    const hasContent = [form.name, form.title, form.email, form.phone, form.location, form.summary, form.skills, ...form.experienceEntries, ...form.educationEntries].some(value => value.trim().length > 0);
    if (!hasContent) return;
    setSaveState("Saving…");
    const timeout = window.setTimeout(() => {
      void (async () => {
        try {
          const id = resumeId || crypto.randomUUID();
          const all = readResumes();
          const current: ResumeRecord = {
            id,
            name: (form.name.trim() || "Untitled resume") + (form.name.trim() ? " · Resume" : ""),
            role: form.title.trim() || "Add your target role",
            updated: new Date().toLocaleString(),
            template,
            data: form,
            sectionOrder,
            hiddenSections,
            ownerId: userId,
          };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(upsertLocalResume(all, current)));
          if (userId) {
            const supabase = createClient();
            const { error } = await supabase.from("resumes").upsert({
              id, user_id: userId, name: current.name, target_role: current.role,
              template, data: form, section_order: sectionOrder, hidden_sections: hiddenSections
            }, { onConflict: "id" });
            if (error) throw error;
          }
          if (!resumeId) {
            setResumeId(id);
            router.replace("/builder?id=" + id + "&template=" + template, { scroll: false });
          }
          setSaveState(userId ? "Synced to your account" : "Saved on this device");
        } catch {
          setSaveState("Save failed. Your local draft is still available.");
        }
      })();
    }, 650);
    return () => window.clearTimeout(timeout);
  }, [form, template, hydrated, resumeId, router, sectionOrder, hiddenSections, userId]);

  useEffect(() => {
    let active = true;
    const loadVersions = async () => {
      if (!hydrated || !userId || !resumeId) {
        setVersions([]);
        return;
      }
      try {
        const supabase = createClient();
        const { data, error } = await supabase.from("resume_versions")
          .select("id,name,target_role,content,created_at")
          .eq("user_id", userId).eq("name", resumeId)
          .order("created_at", { ascending: false }).limit(12);
        if (error) throw error;
        if (active) setVersions((data || []) as ResumeVersion[]);
      } catch {
        if (active) setVersionMessage("Version history could not be loaded right now.");
      }
    };
    void loadVersions();
    return () => { active = false; };
  }, [hydrated, userId, resumeId]);

  const saveVersion = async () => {
    if (!userId || !resumeId) {
      setVersionMessage("Sign in and save this resume to your account before creating a version.");
      return;
    }
    setVersionBusy(true);
    setVersionMessage("");
    try {
      const supabase = createClient();
      const label = new Date().toLocaleString();
      const snapshot = JSON.stringify({ template, data: form, section_order: sectionOrder, hidden_sections: hiddenSections });
      const { data, error } = await supabase.from("resume_versions").insert({
        user_id: userId, name: resumeId, target_role: form.title || "", content: snapshot,
      }).select("id,name,target_role,content,created_at").single();
      if (error) throw error;
      setVersions(current => [data as ResumeVersion, ...current].slice(0, 12));
      setVersionMessage("Version saved · " + label);
    } catch (err) {
      setVersionMessage(err instanceof Error ? err.message : "Could not save this version.");
    } finally {
      setVersionBusy(false);
    }
  };

  const restoreVersion = (version: ResumeVersion) => {
    try {
      const snapshot = JSON.parse(version.content) as {
        template?: string; data?: FormData; section_order?: string[]; hidden_sections?: string[];
      };
      if (!snapshot.data || typeof snapshot.data !== "object") throw new Error("Invalid snapshot");
      setForm({ ...blank, ...snapshot.data });
      setTemplate(snapshot.template || "atlas");
      setSectionOrder(Array.isArray(snapshot.section_order) ? snapshot.section_order.filter(key => SECTION_ORDER.includes(key)) : SECTION_ORDER);
      setHiddenSections(Array.isArray(snapshot.hidden_sections) ? snapshot.hidden_sections.filter(key => SECTION_ORDER.includes(key)) : []);
      setVersionMessage("Version restored. Your current draft will autosave shortly.");
    } catch {
      setVersionMessage("This saved version could not be restored.");
    }
  };

  const active = useMemo(() => templates.find(item => item.id === template) || templates[0], [template]);
  const update = (key: keyof FormData, value: string) => setForm(current => ({ ...current, [key]: value }));
  const updateEntry = (key: "experienceEntries" | "educationEntries", index: number, value: string) =>
    setForm(current => ({ ...current, [key]: current[key].map((entry, i) => i === index ? value : entry) }));
  const addEntry = (key: "experienceEntries" | "educationEntries") =>
    setForm(current => ({ ...current, [key]: [...current[key], ""] }));
  const removeEntry = (key: "experienceEntries" | "educationEntries", index: number) =>
    setForm(current => { const remaining = current[key].filter((_, i) => i !== index); return { ...current, [key]: remaining.length ? remaining : [""] }; });
  const moveSection = (key: string, direction: -1 | 1) => setSectionOrder(current => { const from = current.indexOf(key); const to = from + direction; if (from < 0 || to < 0 || to >= current.length) return current; const next = [...current]; [next[from], next[to]] = [next[to], next[from]]; return next; });
  const toggleSection = (key: string) => setHiddenSections(current => current.includes(key) ? current.filter(item => item !== key) : [...current, key]);
  const removeResume = async () => {
    if (!resumeId) { router.push("/dashboard"); return; }
    if (userId) {
      try {
        const supabase = createClient();
        const { error } = await supabase.from("resumes").delete().eq("id", resumeId).eq("user_id", userId);
        if (error) throw error;
      } catch {
        setSaveState("Cloud delete failed. Your resume has been kept.");
        return;
      }
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(removeLocalResume(readResumes(), resumeId)));
    router.push("/dashboard");
  };
  const sections = [
    { key: "summary" as const, title: "PROFILE", value: form.summary },
    { key: "experience" as const, title: "EXPERIENCE", value: form.experienceEntries.filter(Boolean).join("\n\n") || form.experience },
    { key: "education" as const, title: "EDUCATION", value: form.educationEntries.filter(Boolean).join("\n\n") || form.education },
    { key: "skills" as const, title: "SKILLS", value: form.skills }
  ].sort((a, b) => sectionOrder.indexOf(a.key) - sectionOrder.indexOf(b.key));

  return <div className="builder-shell">
    <header className="builder-top">
      <Link href="/dashboard" className="brand"><span className="brand-mark">F</span><span>FOGE<span className="brand-light"> STUDIO</span></span></Link>
      <div className="builder-center"><span>Resume builder</span><i>/</i><b>{form.name || "Untitled resume"}</b></div>
      <div className="builder-actions">
        <span className="save-state" aria-live="polite">{saveState}</span>
        <button className="button button-outline small-button" onClick={() => window.print()}>↓ Save as PDF</button>
        <Link className="button button-primary small-button" href="/dashboard">Done</Link>
      </div>
    </header>
    <div className="builder-layout">
      <aside className="editor-panel">
        <div className="editor-heading"><div className="eyebrow">YOUR CONTENT</div><h2>Tell your story.</h2><p>Your draft saves automatically. Sign in to sync it securely to your account.</p></div>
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
        <div className="repeatable-heading"><b>Work experience</b><span>{form.experienceEntries.length} {form.experienceEntries.length === 1 ? "entry" : "entries"}</span></div>
        {form.experienceEntries.map((entry, index) => <div className="repeatable-card" key={index}>
          <div className="repeatable-card-top"><b>Position {index + 1}</b>{form.experienceEntries.length > 1 && <button type="button" onClick={() => removeEntry("experienceEntries", index)}>Remove</button>}</div>
          <textarea aria-label={"Experience entry " + (index + 1)} rows={5} value={entry} onChange={e => updateEntry("experienceEntries", index, e.target.value)} placeholder={"Job title · Company\n2022 — Present\nDescribe your impact and measurable results."}/>
        </div>)}
        <button type="button" className="add-entry-button" onClick={() => addEntry("experienceEntries")}>＋ Add another position</button>
        <div className="repeatable-heading"><b>Education</b><span>{form.educationEntries.length} {form.educationEntries.length === 1 ? "entry" : "entries"}</span></div>
        {form.educationEntries.map((entry, index) => <div className="repeatable-card" key={index}>
          <div className="repeatable-card-top"><b>Education {index + 1}</b>{form.educationEntries.length > 1 && <button type="button" onClick={() => removeEntry("educationEntries", index)}>Remove</button>}</div>
          <textarea aria-label={"Education entry " + (index + 1)} rows={4} value={entry} onChange={e => updateEntry("educationEntries", index, e.target.value)} placeholder={"Degree · Institution\nGraduation year\nRelevant details (optional)."}/>
        </div>)}
        <button type="button" className="add-entry-button" onClick={() => addEntry("educationEntries")}>＋ Add education</button>
        <label>Skills<textarea rows={4} value={form.skills} onChange={e => update("skills", e.target.value)} placeholder="Add skills separated by commas."/></label>
        <div className="editor-section-title">03 <b>DESIGN</b></div>
        <label>Resume template<select value={template} onChange={e => setTemplate(e.target.value)}>{templates.map(item => <option value={item.id} key={item.id} disabled={allowedTemplateIds !== null && !allowedTemplateIds.includes(item.id)}>{item.name} · {item.category}{item.minTier !== "free" ? " · " + item.minTier.toUpperCase() : ""}</option>)}</select></label>
        {entitlementNotice && <p className="subscription-notice" role="status">{entitlementNotice} <Link href="/templates">View plans</Link></p>}
        <div className="editor-section-title">04 <b>SECTION LAYOUT</b></div>
        <p className="layout-help">Choose what appears on your resume and arrange the sections in your preferred order.</p>
        <div className="section-layout-list">{sectionOrder.map((key, index) => <div className="section-layout-row" key={key}><span className="section-layout-name">{SECTION_LABELS[key]}</span><div className="section-layout-actions"><button type="button" onClick={() => moveSection(key, -1)} disabled={index === 0} aria-label={"Move " + SECTION_LABELS[key] + " up"}>↑</button><button type="button" onClick={() => moveSection(key, 1)} disabled={index === sectionOrder.length - 1} aria-label={"Move " + SECTION_LABELS[key] + " down"}>↓</button><button type="button" className={hiddenSections.includes(key) ? "is-hidden" : ""} onClick={() => toggleSection(key)}>{hiddenSections.includes(key) ? "Show" : "Hide"}</button></div></div>)}</div>
        <div className="editor-bottom-actions"><button className="button button-dark full-button" onClick={() => window.print()}>Save as PDF ↗</button>{resumeId && <button className="delete-resume" onClick={() => setShowDelete(true)}>Delete this resume</button>}</div>
        <section className="version-history-panel">
          <div className="editor-section-title">05 <b>VERSION HISTORY</b></div>
          <p className="layout-help">Save a named restore point before major edits. The latest 12 snapshots are kept.</p>
          <button type="button" className="button button-outline full-button" onClick={() => void saveVersion()} disabled={versionBusy}>
            {versionBusy ? "Saving version…" : "＋ Save current version"}
          </button>
          {versionMessage && <p className="reminder-empty" role="status">{versionMessage}</p>}
          {versions.length > 0 && <div className="reminder-list">{versions.map(version => (
            <article className="reminder-row" key={version.id}>
              <div><b>{version.target_role || "Resume snapshot"}</b><span>{new Date(version.created_at).toLocaleString()}</span></div>
              <button type="button" className="button button-outline small-button" onClick={() => restoreVersion(version)}>Restore</button>
            </article>
          ))}</div>}
          {!userId && <p className="reminder-empty">Account sign-in is required for cloud version history.</p>}
        </section>
        <p className="local-note">Unsigned drafts stay in this browser. When signed in, drafts sync to your private account.</p>
      </aside>
      <main className="preview-panel">
        <div className="preview-toolbar"><span>LIVE PREVIEW</span><span>A4 · {active.name} layout</span></div>
        <article className={"resume-live template-" + template} style={{ "--accent": active.accent } as CSSProperties}>
          <div className="live-header">
            <h1>{form.name || "Your Name"}</h1><h2>{form.title || "Professional Title"}</h2>
            <p>{[form.location, form.email, form.phone].filter(Boolean).join("　·　") || "City · email@example.com · phone"}</p>
          </div>
          {sections.filter(section => !hiddenSections.includes(section.key)).map(section => section.value.trim() && <section key={section.key} className={"resume-section resume-section-" + section.key}><h3>{section.title}</h3><p className={section.key === "experience" || section.key === "education" ? "preserve-lines" : ""}>{section.value}</p></section>)}
          {!sections.some(section => !hiddenSections.includes(section.key) && section.value.trim()) && <div className="preview-empty"><span>✦</span><b>Your resume takes shape here.</b><p>Start adding your details in the editor. Your preview updates as you type.</p></div>}
          <div className="resume-footer-mark">FOGE RESUME STUDIO</div>
        </article>
      </main>
    </div>
    {showDelete && <div className="modal-backdrop" role="presentation"><div className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="delete-title"><h3 id="delete-title">Delete this resume?</h3><p>This removes the saved draft from this browser. This cannot be undone.</p><div><button className="button button-outline" onClick={() => setShowDelete(false)}>Keep resume</button><button className="button button-danger" onClick={removeResume}>Delete permanently</button></div></div></div>}
  </div>;
}
export default function BuilderPage() {
  return <Suspense fallback={<main className="loading-screen"><h1>Opening your studio</h1><p role="status" aria-live="polite">Preparing your resume builder…</p></main>}><BuilderContent/></Suspense>;
}
