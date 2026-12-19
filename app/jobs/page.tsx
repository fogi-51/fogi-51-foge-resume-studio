"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

const stages = ["Saved", "Applied", "Assessment", "Interview", "Offer", "Rejected"] as const;
type Stage = typeof stages[number];
type Job = {
  id: string; company: string; role: string; stage: Stage; applied_date: string | null;
  job_url: string | null; location: string | null; salary: string | null; notes: string | null;
  follow_up_date: string | null; updated_at: string;
};
type JobForm = {
  company: string; role: string; stage: Stage; applied_date: string; job_url: string;
  location: string; salary: string; notes: string; follow_up_date: string;
};
const emptyForm: JobForm = { company: "", role: "", stage: "Saved", applied_date: "", job_url: "", location: "", salary: "", notes: "", follow_up_date: "" };

export default function JobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [form, setForm] = useState<JobForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("All");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [userId, setUserId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error("Please sign in to access your job tracker.");
      setUserId(user.id);
      const { data, error: queryError } = await supabase.from("job_applications").select("*").eq("user_id", user.id).order("updated_at", { ascending: false });
      if (queryError) throw queryError;
      setJobs((data || []) as Job[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your applications.");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return jobs.filter(job => (stageFilter === "All" || job.stage === stageFilter) &&
      (!term || (job.company + " " + job.role + " " + (job.location || "")).toLowerCase().includes(term)));
  }, [jobs, search, stageFilter]);

  const counts = useMemo(() => ({
    active: jobs.filter(job => !["Rejected", "Offer"].includes(job.stage)).length,
    interviews: jobs.filter(job => job.stage === "Interview").length,
    offers: jobs.filter(job => job.stage === "Offer").length,
    followUps: jobs.filter(job => job.follow_up_date && job.follow_up_date <= new Date().toISOString().slice(0, 10) && !["Rejected", "Offer"].includes(job.stage)).length,
  }), [jobs]);

  const resetForm = () => { setForm(emptyForm); setEditingId(null); setError(""); setNotice(""); };
  const editJob = (job: Job) => {
    setEditingId(job.id);
    setForm({ company: job.company, role: job.role, stage: job.stage, applied_date: job.applied_date || "", job_url: job.job_url || "", location: job.location || "", salary: job.salary || "", notes: job.notes || "", follow_up_date: job.follow_up_date || "" });
    setError(""); setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const saveJob = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!userId) { setError("Your account session is not ready. Refresh and try again."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const supabase = createClient();
      const payload = {
        user_id: userId, company: form.company.trim(), role: form.role.trim(), stage: form.stage,
        applied_date: form.applied_date || null, job_url: form.job_url.trim() || null,
        location: form.location.trim() || null, salary: form.salary.trim() || null,
        notes: form.notes.trim() || null, follow_up_date: form.follow_up_date || null,
        updated_at: new Date().toISOString(),
      };
      const query = editingId
        ? supabase.from("job_applications").update(payload).eq("id", editingId).eq("user_id", userId).select().single()
        : supabase.from("job_applications").insert(payload).select().single();
      const { data, error: saveError } = await query;
      if (saveError) throw saveError;
      setJobs(current => [data as Job, ...current.filter(item => item.id !== (data as Job).id)]);
      setForm(emptyForm); setEditingId(null); setNotice(editingId ? "Application updated." : "Application saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this application.");
    } finally { setBusy(false); }
  };

  const deleteJob = async (job: Job) => {
    if (!window.confirm("Delete the " + job.role + " application at " + job.company + "?")) return;
    try {
      const supabase = createClient();
      const { error: deleteError } = await supabase.from("job_applications").delete().eq("id", job.id).eq("user_id", userId);
      if (deleteError) throw deleteError;
      setJobs(current => current.filter(item => item.id !== job.id));
      if (editingId === job.id) resetForm();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not delete this application."); }
  };

  return <div className="app-shell">
    <aside className="sidebar">
      <Link href="/" className="brand side-brand"><span className="brand-mark">F</span><span>FOGE<span className="brand-light"> STUDIO</span></span></Link>
      <div className="side-label">WORKSPACE</div>
      <Link className="side-link" href="/dashboard"><span>▦</span> Overview</Link>
      <Link className="side-link" href="/templates"><span>▤</span> Resume templates</Link>
      <Link className="side-link" href="/builder"><span>✎</span> Resume builder</Link>
      <div className="side-label side-gap">CAREER TOOLS</div>
      <Link className="side-link active" href="/jobs"><span>⌕</span> Job tracker</Link>
      <Link className="side-link" href="/interview"><span>✳</span> Interview prep</Link>
      <Link className="side-link" href="/career"><span>◎</span> Career goals</Link>
      <Link className="side-link" href="/cover-letters"><span>▤</span> Cover letters</Link>
      <Link className="side-link" href="/ats"><span>⌁</span> ATS analyzer</Link>
      <Link className="side-link" href="/ai-writer"><span>✧</span> AI writer</Link>
      <div className="sidebar-bottom"><div className="help-card"><b>Keep every opportunity moving.</b><p>Track the next action, not just the application.</p><Link href="/interview">Prepare for interviews ↗</Link></div><div className="profile-mini"><span>F</span><div><b>FOGE Workspace</b><small>Personal workspace</small></div></div></div>
    </aside>
    <main className="dashboard-main">
      <header className="dash-top"><div className="breadcrumb">Workspace <span>/</span> Job tracker</div><Link className="text-link" href="/dashboard">Back to overview →</Link></header>
      <section className="dash-content jobs-content">
        <div className="welcome-row"><div><div className="eyebrow">CAREER PIPELINE</div><h1>Make every application count.</h1><p>Keep opportunities, follow-ups and interview stages organised in one place.</p></div></div>
        <div className="stats-grid jobs-stats">
          <article className="stat-card"><span>ACTIVE APPLICATIONS</span><b>{counts.active.toString().padStart(2,"0")}</b><small>In your pipeline</small></article>
          <article className="stat-card"><span>INTERVIEWS</span><b>{counts.interviews.toString().padStart(2,"0")}</b><small>Conversations in progress</small></article>
          <article className="stat-card"><span>OFFERS</span><b>{counts.offers.toString().padStart(2,"0")}</b><small>Positive outcomes</small></article>
          <article className="stat-card"><span>FOLLOW-UPS DUE</span><b>{counts.followUps.toString().padStart(2,"0")}</b><small>Needs your attention</small></article>
        </div>
        <div className="jobs-layout">
          <section className="jobs-form-card">
            <div className="jobs-form-heading"><div><div className="eyebrow">{editingId ? "UPDATE APPLICATION" : "NEW OPPORTUNITY"}</div><h2>{editingId ? "Edit application" : "Add an application"}</h2></div>{editingId && <button className="text-link" type="button" onClick={resetForm}>Cancel edit</button>}</div>
            <form onSubmit={saveJob} className="jobs-form">
              <label>Company<input required maxLength={120} value={form.company} onChange={e => setForm({ ...form, company: e.target.value })} placeholder="Company name"/></label>
              <label>Job title<input required maxLength={160} value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} placeholder="e.g. Senior IT Executive"/></label>
              <label>Stage<select value={form.stage} onChange={e => setForm({ ...form, stage: e.target.value as Stage })}>{stages.map(stage => <option key={stage}>{stage}</option>)}</select></label>
              <label>Location<input maxLength={120} value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="City or Remote"/></label>
              <div className="jobs-form-pair"><label>Applied date<input type="date" value={form.applied_date} onChange={e => setForm({ ...form, applied_date: e.target.value })}/></label><label>Follow-up date<input type="date" value={form.follow_up_date} onChange={e => setForm({ ...form, follow_up_date: e.target.value })}/></label></div>
              <label>Salary / range<input maxLength={80} value={form.salary} onChange={e => setForm({ ...form, salary: e.target.value })} placeholder="Optional"/></label>
              <label>Job link<input type="url" value={form.job_url} onChange={e => setForm({ ...form, job_url: e.target.value })} placeholder="https://…"/></label>
              <label>Notes<textarea rows={3} maxLength={3000} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="Recruiter contact, next steps, interview notes…"/></label>
              {error && <p className="jobs-message error" role="alert">{error}</p>}
              {notice && <p className="jobs-message success" role="status">{notice}</p>}
              <button className="button button-primary jobs-save" disabled={busy}>{busy ? "Saving…" : editingId ? "Update application ↗" : "Save application ↗"}</button>
            </form>
          </section>
          <section className="jobs-list-panel">
            <div className="dash-section-head"><div><h2>Your pipeline</h2><p>{jobs.length} application{jobs.length === 1 ? "" : "s"} tracked</p></div></div>
            <div className="jobs-filters"><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search company or role" aria-label="Search applications"/><select value={stageFilter} onChange={e => setStageFilter(e.target.value)} aria-label="Filter by stage"><option>All</option>{stages.map(stage => <option key={stage}>{stage}</option>)}</select></div>
            {filtered.length === 0 ? <div className="empty-state jobs-empty"><div className="empty-icon">⌕</div><h3>{jobs.length ? "No applications match." : "Your pipeline starts here."}</h3><p>{jobs.length ? "Change the search or stage filter." : "Add your first opportunity and track it from saved to offer."}</p></div> :
              <div className="jobs-list">{filtered.map(job => <article className="job-card" key={job.id}>
                <div className="job-card-top"><div className="job-company-mark">{job.company.slice(0,1).toUpperCase()}</div><div className="job-card-title"><b>{job.role}</b><span>{job.company}{job.location ? " · " + job.location : ""}</span></div><span className={"job-stage stage-" + job.stage.toLowerCase()}>{job.stage}</span></div>
                <div className="job-card-meta">{job.applied_date && <span>Applied {new Date(job.applied_date + "T00:00:00").toLocaleDateString()}</span>}{job.salary && <span>{job.salary}</span>}{job.follow_up_date && <span className={job.follow_up_date <= new Date().toISOString().slice(0,10) ? "follow-up-due" : ""}>Follow up {new Date(job.follow_up_date + "T00:00:00").toLocaleDateString()}</span>}</div>
                {job.notes && <p className="job-card-notes">{job.notes}</p>}
                <div className="job-card-actions">{job.job_url && <a href={job.job_url} target="_blank" rel="noreferrer">Open job link ↗</a>}<button onClick={() => editJob(job)}>Edit</button><button onClick={() => void deleteJob(job)}>Delete</button></div>
              </article>)}</div>}
          </section>
        </div>
      </section>
    </main>
  </div>;
}
