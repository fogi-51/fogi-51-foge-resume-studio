"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { templates } from "@/lib/templates";
import { createClient } from "@/lib/supabase/client";
import { getVisibleLocalResumes, mergeCloudAndLocalResumes, removeLocalResume, toResumeUpsertRows, upsertLocalResume } from "@/lib/resume-sync";

type Resume = { id: string; name: string; role: string; updated: string; template: string; data?: Record<string, unknown>; sectionOrder?: string[]; hiddenSections?: string[]; ownerId?: string | null };
const STORAGE_KEY = "foge-resumes";
function readResumes(): Resume[] {
  try { const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); return Array.isArray(parsed) ? parsed : []; }
  catch { return []; }
}

export default function Dashboard() {
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [search, setSearch] = useState("");
  const [accountEmail, setAccountEmail] = useState("");
  const [accountId, setAccountId] = useState<string | null>(null);
  const [pendingLocalDrafts, setPendingLocalDrafts] = useState(0);
  const [storageState, setStorageState] = useState("Loading workspace…");
  const [workspaceError, setWorkspaceError] = useState("");
  useEffect(() => {
    let active = true;
    const loadWorkspace = async () => {
      const local = readResumes();
      let resolvedUserId: string | null = null;
      try {
        const supabase = createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        resolvedUserId = user?.id || null;
        if (!user) {
          if (active) {
            setAccountId(null);
            setPendingLocalDrafts(0);
            setResumes(getVisibleLocalResumes(local, null));
            setStorageState("Device drafts");
          }
          return;
        }
        const { data, error } = await supabase.from("resumes")
          .select("id,name,target_role,template,data,section_order,hidden_sections,updated_at")
          .eq("user_id", user.id).order("updated_at", { ascending: false });
        if (error) throw error;
        const cloud: Resume[] = (data || []).map(item => ({
          id: item.id, name: item.name, role: item.target_role || "Add your target role",
          updated: new Date(item.updated_at).toLocaleString(), template: item.template || "atlas",
          data: item.data as Record<string, unknown>, sectionOrder: item.section_order as string[],
          hiddenSections: item.hidden_sections as string[], ownerId: user.id,
        }));
        const ownLocal = getVisibleLocalResumes(local, user.id);
        const cloudIds = new Set(cloud.map(item => item.id));
        const deviceOnly = ownLocal.filter(item => !cloudIds.has(item.id));
        let migrationFailed = false;
        if (deviceOnly.length) {
          const { error: syncError } = await supabase.from("resumes")
            .upsert(toResumeUpsertRows(deviceOnly, user.id), { onConflict: "id" });
          migrationFailed = Boolean(syncError);
        }
        if (active) {
          setAccountEmail(user.email || "");
          setAccountId(user.id);
          setPendingLocalDrafts(getVisibleLocalResumes(local, null).length);
          setResumes(mergeCloudAndLocalResumes(cloud, ownLocal));
          setStorageState(migrationFailed ? "Cloud sync needs attention" : "Cloud sync enabled");
        }
      } catch {
        if (active) {
          setResumes(getVisibleLocalResumes(local, resolvedUserId));
          setPendingLocalDrafts(resolvedUserId ? getVisibleLocalResumes(local, null).length : 0);
          setStorageState("Device drafts");
        }
      }
    };
    void loadWorkspace();
    return () => { active = false; };
  }, []);
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return term ? resumes.filter(item => (item.name + " " + item.role + " " + item.template).toLowerCase().includes(term)) : resumes;
  }, [resumes, search]);
  const createResume = () => {
    const item: Resume = { id: crypto.randomUUID(), name: "Untitled resume", role: "Add your target role", updated: "Just now", template: "atlas", ownerId: accountId };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(upsertLocalResume(readResumes(), item)));
    setResumes(current => upsertLocalResume(current, item));
    window.location.href = "/builder?id=" + item.id;
  };
  const duplicateResume = async (item: Resume) => {
    const copy = { ...item, id: crypto.randomUUID(), name: item.name + " (Copy)", updated: "Just now", ownerId: accountId };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(upsertLocalResume(readResumes(), copy)));
    setResumes(current => upsertLocalResume(current, copy));
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (user) {
        const { error } = await supabase.from("resumes")
          .upsert(toResumeUpsertRows([copy], user.id), { onConflict: "id" });
        if (error) throw error;
      }
    } catch {
      setWorkspaceError("The copy is saved on this device, but could not be synced to your account yet.");
      setStorageState("Cloud sync needs attention");
    }
  };
  const importDeviceDrafts = async () => {
    if (!accountId) return;
    const guestDrafts = getVisibleLocalResumes(readResumes(), null);
    if (!guestDrafts.length) { setPendingLocalDrafts(0); return; }
    if (!window.confirm("Import " + guestDrafts.length + " device-only draft(s) into the currently signed-in account? Older drafts may not be linked to an account yet.")) return;
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user || user.id !== accountId) throw authError || new Error("The signed-in account changed.");
      const { error } = await supabase.from("resumes")
        .upsert(toResumeUpsertRows(guestDrafts, user.id), { onConflict: "id" });
      if (error) throw error;
      const imported = guestDrafts.map(item => ({ ...item, ownerId: user.id }));
      const importedIds = new Set(imported.map(item => item.id));
      const all = readResumes();
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...all.filter(item => !importedIds.has(item.id)), ...imported]));
      setResumes(current => mergeCloudAndLocalResumes(current, imported));
      setPendingLocalDrafts(0);
      setStorageState("Cloud sync enabled");
      setWorkspaceError("");
    } catch {
      setWorkspaceError("Device drafts were not imported. They remain unchanged on this device.");
      setStorageState("Cloud sync needs attention");
    }
  };

  const deleteResume = async (id: string) => {
    const item = resumes.find(resume => resume.id === id);
    if (!item || !window.confirm("Delete " + item.name + "? This cannot be undone.")) return;
    setWorkspaceError("");
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (user) {
        const { error } = await supabase.from("resumes").delete().eq("id", id).eq("user_id", user.id);
        if (error) throw error;
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(removeLocalResume(readResumes(), id)));
      setResumes(current => removeLocalResume(current, id));
    } catch {
      setWorkspaceError("Could not delete this resume from your account. It has been kept so it does not reappear unexpectedly.");
    }
  };

  const signOut = async () => {\n    try {\n      const supabase = createClient();\n      const { error } = await supabase.auth.signOut({ scope: "local" });\n      if (error) throw error;\n      window.location.replace("/login?message=signed_out");\n    } catch {\n      // Supabase clears the local session before its best-effort refresh-token revocation.\n      // Leave other devices signed in and return this browser to the sign-in screen.\n      window.location.replace("/login?error=signout_failed");\n    }\n  };

  return <div className="app-shell">
    <aside className="sidebar">
      <Link href="/" className="brand side-brand"><span className="brand-mark">F</span><span>FOGE<span className="brand-light"> STUDIO</span></span></Link>
      <div className="side-label">WORKSPACE</div>
      <Link className="side-link active" href="/dashboard"><span>▦</span> Overview</Link>
      <Link className="side-link" href="/templates"><span>▤</span> Resume templates</Link>
      <Link className="side-link" href="/builder"><span>✎</span> Resume builder</Link>
      <div className="side-label side-gap">CAREER TOOLS</div>
      <Link className="side-link" href="/jobs"><span>⌕</span> Job tracker</Link><Link className="side-link" href="/interview"><span>✳</span> Interview prep</Link><Link className="side-link" href="/career"><span>◎</span> Career goals</Link><Link className="side-link" href="/cover-letters"><span>▤</span> Cover letters</Link><Link className="side-link" href="/ats"><span>⌁</span> ATS analyzer</Link><Link className="side-link" href="/ai-writer"><span>✧</span> AI writer</Link>
      <div className="sidebar-bottom"><div className="help-card"><b>Make your next move count.</b><p>Your career workspace is just getting started.</p><Link href="/templates">Browse templates ↗</Link></div><div className="profile-mini"><span aria-hidden="true">F</span><div className="profile-mini-copy"><b>{accountEmail || "FOGE Workspace"}</b><small>{accountId ? "Signed-in account" : "Personal workspace"}</small></div><button className="sidebar-signout" type="button" onClick={signOut} aria-label="Sign out of your account" title="Sign out">Sign out ↗</button></div></div>
    </aside>
    <main className="dashboard-main">
      <header className="dash-top"><div className="breadcrumb">Workspace <span>/</span> Overview</div><div className="top-right"><span className="status-pill"><i/> {storageState}</span>{accountEmail && <span className="account-email">{accountEmail}</span>}<button className="signout-button" type="button" onClick={signOut} aria-label="Sign out of your account">Sign out</button><span className="user-avatar">F</span></div></header>
      <section className="dash-content">
        {workspaceError && <p className="jobs-message error" role="alert">{workspaceError}</p>}
        {accountId && pendingLocalDrafts > 0 && <div className="jobs-message" role="status">
          <span>{pendingLocalDrafts} older device-only draft(s) are kept separate from this account.</span>
          <button className="button button-outline small-button" onClick={importDeviceDrafts}>Import device drafts</button>
        </div>}
        <div className="welcome-row"><div><div className="eyebrow">YOUR CAREER WORKSPACE</div><h1>Good things start with a plan.</h1><p>Build your story, keep your progress in one place, and move forward with purpose.</p></div><button className="button button-primary" onClick={createResume}>＋ Create resume</button></div>
        <div className="stats-grid"><article className="stat-card"><span>RESUMES CREATED</span><b>{resumes.length.toString().padStart(2,"0")}</b><small>Your career documents</small></article><article className="stat-card"><span>TEMPLATES AVAILABLE</span><b>06</b><small>Distinct visual styles</small></article><article className="stat-card"><span>CAREER WORKSPACE</span><b>01</b><small>One place to get organised</small></article></div>
        <div className="dash-section-head"><div><h2>Your resumes</h2><p>Open a draft, make a copy or remove an old version.</p></div><Link className="text-link" href="/templates">Explore templates →</Link></div>
        {resumes.length > 0 && <div className="resume-search"><span>⌕</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search resumes by name, role or template" aria-label="Search resumes"/><span className="search-count">{filtered.length} of {resumes.length}</span></div>}
        {resumes.length === 0 ? <div className="empty-state"><div className="empty-icon">▤</div><h3>Your next opportunity deserves a great resume.</h3><p>Start with a template. Add your experience. Make it yours.</p><button className="button button-dark" onClick={createResume}>Create your first resume <span>↗</span></button></div> :
          filtered.length === 0 ? <div className="empty-state compact-empty"><h3>No resumes match that search.</h3><p>Try a different name, role or template.</p><button className="button button-outline" onClick={() => setSearch("")}>Clear search</button></div> :
          <div className="resume-list">{filtered.map(item => <article className="resume-row" key={item.id}>
            <Link className="resume-row-main" href={"/builder?id=" + item.id}><div className="mini-doc"><b>{(item.name || "R").slice(0,1).toUpperCase()}</b><i/><i/><i/></div><div className="resume-info"><b>{item.name}</b><span>{item.role}</span></div><span className="resume-template">{templates.find(t => t.id === item.template)?.name ?? "Atlas"} template</span><span className="resume-updated">{item.updated}</span><span className="resume-open">↗</span></Link>
            <div className="resume-row-actions"><button onClick={() => duplicateResume(item)} aria-label={"Duplicate " + item.name} title="Duplicate">⧉</button><button onClick={() => deleteResume(item.id)} aria-label={"Delete " + item.name} title="Delete">×</button></div>
          </article>)}</div>}
        <div className="dash-section-head template-head"><div><h2>A good place to begin</h2><p>Choose a layout that fits the story you want to tell.</p></div><Link className="text-link" href="/templates">View all templates →</Link></div>
        <div className="template-preview-grid">{templates.slice(0,3).map(item => <Link className="template-preview" href={"/builder?template=" + item.id} key={item.id}><div className="template-paper" style={{ "--accent": item.accent } as CSSProperties}><div className="paper-title">YOUR NAME</div><div className="paper-subtitle">YOUR PROFESSIONAL TITLE</div><div className="paper-rule"/><i/><i/><i className="short"/><b>EXPERIENCE</b><i/><i/><i className="short"/></div><b>{item.name}</b><span>{item.category} · Resume template</span></Link>)}</div>
      </section>
    </main>
  </div>;
}
