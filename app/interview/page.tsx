"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

type SessionStatus = "planned" | "in_progress" | "completed";
type InterviewSession = { id: string; company: string; target_role: string; interview_date: string | null; status: SessionStatus; notes: string; updated_at: string };
type InterviewAnswer = { id: string; question: string; answer: string; target_role: string | null; updated_at: string };
const starterQuestions = [
  "Tell me about yourself and your professional journey.",
  "Describe a difficult technical problem you solved.",
  "How do you prioritise incidents when several systems are down?",
  "Tell me about a time you improved a process or reduced recurring issues.",
  "Why are you interested in this role and our organisation?",
];
const statusLabel: Record<SessionStatus,string> = { planned: "Planned", in_progress: "In progress", completed: "Completed" };

export default function InterviewPage() {
  const [sessions, setSessions] = useState<InterviewSession[]>([]);
  const [answers, setAnswers] = useState<InterviewAnswer[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [sessionForm, setSessionForm] = useState({ company: "", target_role: "", interview_date: "", status: "planned" as SessionStatus, notes: "" });
  const [answerForm, setAnswerForm] = useState({ question: "", answer: "", target_role: "" });
  const [editingSession, setEditingSession] = useState<string | null>(null);
  const [editingAnswer, setEditingAnswer] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error("Please sign in to access interview preparation.");
      setUserId(user.id);
      const [sessionResult, answerResult] = await Promise.all([
        supabase.from("interview_sessions").select("*").eq("user_id", user.id).order("interview_date", { ascending: true }),
        supabase.from("interview_answers").select("*").eq("user_id", user.id).order("updated_at", { ascending: false }),
      ]);
      if (sessionResult.error) throw sessionResult.error;
      if (answerResult.error) throw answerResult.error;
      setSessions((sessionResult.data || []) as InterviewSession[]);
      setAnswers((answerResult.data || []) as InterviewAnswer[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load interview workspace.");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const counts = useMemo(() => ({
    planned: sessions.filter(item => item.status === "planned").length,
    active: sessions.filter(item => item.status === "in_progress").length,
    completed: sessions.filter(item => item.status === "completed").length,
  }), [sessions]);

  const saveSession = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!userId) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const supabase = createClient();
      const payload = {
        user_id: userId, company: sessionForm.company.trim(), target_role: sessionForm.target_role.trim(),
        interview_date: sessionForm.interview_date ? new Date(sessionForm.interview_date).toISOString() : null,
        status: sessionForm.status, notes: sessionForm.notes.trim(), updated_at: new Date().toISOString(),
      };
      const result = editingSession
        ? await supabase.from("interview_sessions").update(payload).eq("id", editingSession).eq("user_id", userId).select().single()
        : await supabase.from("interview_sessions").insert(payload).select().single();
      if (result.error) throw result.error;
      const item = result.data as InterviewSession;
      setSessions(current => [item, ...current.filter(row => row.id !== item.id)]);
      setSessionForm({ company: "", target_role: "", interview_date: "", status: "planned", notes: "" });
      setEditingSession(null); setNotice(editingSession ? "Interview session updated." : "Interview session saved.");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save interview session."); }
    finally { setBusy(false); }
  };

  const editSession = (item: InterviewSession) => {
    setEditingSession(item.id);
    setSessionForm({
      company: item.company, target_role: item.target_role,
      interview_date: item.interview_date ? new Date(item.interview_date).toISOString().slice(0,16) : "",
      status: item.status, notes: item.notes || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteSession = async (item: InterviewSession) => {
    if (!window.confirm("Delete the interview session for " + (item.company || item.target_role) + "?")) return;
    const supabase = createClient();
    const { error: deleteError } = await supabase.from("interview_sessions").delete().eq("id", item.id).eq("user_id", userId);
    if (deleteError) setError(deleteError.message);
    else setSessions(current => current.filter(row => row.id !== item.id));
  };

  const saveAnswer = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!userId) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const supabase = createClient();
      const payload = { user_id: userId, question: answerForm.question.trim(), answer: answerForm.answer.trim(), target_role: answerForm.target_role.trim() || null, updated_at: new Date().toISOString() };
      const result = editingAnswer
        ? await supabase.from("interview_answers").update(payload).eq("id", editingAnswer).eq("user_id", userId).select().single()
        : await supabase.from("interview_answers").insert(payload).select().single();
      if (result.error) throw result.error;
      const item = result.data as InterviewAnswer;
      setAnswers(current => [item, ...current.filter(row => row.id !== item.id)]);
      setAnswerForm({ question: "", answer: "", target_role: "" });
      setEditingAnswer(null); setNotice(editingAnswer ? "Answer updated." : "Answer saved to your practice bank.");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save your answer."); }
    finally { setBusy(false); }
  };

  const deleteAnswer = async (item: InterviewAnswer) => {
    if (!window.confirm("Delete this practice answer?")) return;
    const supabase = createClient();
    const { error: deleteError } = await supabase.from("interview_answers").delete().eq("id", item.id).eq("user_id", userId);
    if (deleteError) setError(deleteError.message);
    else setAnswers(current => current.filter(row => row.id !== item.id));
  };

  return <div className="app-shell">
    <aside className="sidebar">
      <Link href="/" className="brand side-brand"><span className="brand-mark">F</span><span>FOGE<span className="brand-light"> STUDIO</span></span></Link>
      <div className="side-label">WORKSPACE</div>
      <Link className="side-link" href="/dashboard"><span>▦</span> Overview</Link>
      <Link className="side-link" href="/templates"><span>▤</span> Resume templates</Link>
      <Link className="side-link" href="/builder"><span>✎</span> Resume builder</Link>
      <div className="side-label side-gap">CAREER TOOLS</div>
      <Link className="side-link" href="/jobs"><span>⌕</span> Job tracker</Link>
      <Link className="side-link active" href="/interview"><span>✳</span> Interview prep</Link>
      <Link className="side-link" href="/career"><span>◎</span> Career goals</Link>
      <Link className="side-link" href="/cover-letters"><span>▤</span> Cover letters</Link>
      <Link className="side-link" href="/ats"><span>⌁</span> ATS analyzer</Link>
      <Link className="side-link" href="/ai-writer"><span>✧</span> AI writer</Link>
      <div className="sidebar-bottom"><div className="help-card"><b>Prepare with intention.</b><p>Capture your stories and practise clear answers.</p><Link href="/jobs">Review your pipeline ↗</Link></div><div className="profile-mini"><span>F</span><div><b>FOGE Workspace</b><small>Personal workspace</small></div></div></div>
    </aside>
    <main className="dashboard-main">
      <header className="dash-top"><div className="breadcrumb">Workspace <span>/</span> Interview preparation</div><Link className="text-link" href="/dashboard">Back to overview →</Link></header>
      <section className="dash-content interview-content">
        <div className="welcome-row"><div><div className="eyebrow">INTERVIEW WORKSPACE</div><h1>Walk in prepared.</h1><p>Plan upcoming conversations and build a reusable bank of strong answers.</p></div></div>
        <div className="stats-grid interview-stats">
          <article className="stat-card"><span>PLANNED</span><b>{counts.planned.toString().padStart(2,"0")}</b><small>Upcoming sessions</small></article>
          <article className="stat-card"><span>IN PROGRESS</span><b>{counts.active.toString().padStart(2,"0")}</b><small>Active preparation</small></article>
          <article className="stat-card"><span>COMPLETED</span><b>{counts.completed.toString().padStart(2,"0")}</b><small>Past sessions</small></article>
          <article className="stat-card"><span>ANSWER BANK</span><b>{answers.length.toString().padStart(2,"0")}</b><small>Saved practice answers</small></article>
        </div>
        {error && <p className="jobs-message error" role="alert">{error}</p>}
        {notice && <p className="jobs-message success" role="status">{notice}</p>}
        <div className="interview-grid">
          <section className="jobs-form-card">
            <div className="jobs-form-heading"><div><div className="eyebrow">INTERVIEW CALENDAR</div><h2>{editingSession ? "Edit interview" : "Plan an interview"}</h2></div>{editingSession && <button className="text-link" type="button" onClick={() => {setEditingSession(null);setSessionForm({company:"",target_role:"",interview_date:"",status:"planned",notes:""});}}>Cancel</button>}</div>
            <form onSubmit={saveSession} className="jobs-form">
              <label>Company<input required value={sessionForm.company} onChange={e=>setSessionForm({...sessionForm,company:e.target.value})} placeholder="Company name"/></label>
              <label>Target role<input required value={sessionForm.target_role} onChange={e=>setSessionForm({...sessionForm,target_role:e.target.value})} placeholder="Role you are interviewing for"/></label>
              <label>Date and time<input type="datetime-local" value={sessionForm.interview_date} onChange={e=>setSessionForm({...sessionForm,interview_date:e.target.value})}/></label>
              <label>Status<select value={sessionForm.status} onChange={e=>setSessionForm({...sessionForm,status:e.target.value as SessionStatus})}><option value="planned">Planned</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select></label>
              <label>Preparation notes<textarea rows={3} value={sessionForm.notes} onChange={e=>setSessionForm({...sessionForm,notes:e.target.value})} placeholder="Topics to revise, people to meet, questions to ask…"/></label>
              <button className="button button-primary jobs-save" disabled={busy}>{busy ? "Saving…" : editingSession ? "Update session ↗" : "Save interview ↗"}</button>
            </form>
            <div className="starter-questions"><div className="eyebrow">PRACTICE PROMPTS</div><h3>Start with these questions</h3>{starterQuestions.map(question=><button key={question} type="button" onClick={()=>{setAnswerForm(current=>({...current,question}));setEditingAnswer(null);}}>{question}<span>＋</span></button>)}</div>
          </section>
          <section className="interview-right">
            <div className="jobs-list-panel">
              <div className="dash-section-head"><div><h2>Upcoming interviews</h2><p>Your planned and completed sessions</p></div></div>
              {sessions.length===0 ? <div className="empty-state jobs-empty"><h3>No interviews planned yet.</h3><p>Add a session to keep your preparation on track.</p></div> :
                <div className="interview-session-list">{sessions.map(item=><article className="interview-session-card" key={item.id}>
                  <div className="interview-session-top"><div><b>{item.company}</b><span>{item.target_role}</span></div><span className={"job-stage session-"+item.status}>{statusLabel[item.status]}</span></div>
                  {item.interview_date && <p>{new Date(item.interview_date).toLocaleString()}</p>}{item.notes && <p className="interview-notes">{item.notes}</p>}
                  <div className="job-card-actions"><button onClick={()=>editSession(item)}>Edit</button><button onClick={()=>void deleteSession(item)}>Delete</button></div>
                </article>)}</div>}
            </div>
            <div className="jobs-list-panel answer-bank-panel">
              <div className="dash-section-head"><div><h2>Answer practice bank</h2><p>Save and refine answers you can reuse.</p></div></div>
              <form onSubmit={saveAnswer} className="jobs-form answer-form">
                <label>Question<input required value={answerForm.question} onChange={e=>setAnswerForm({...answerForm,question:e.target.value})} placeholder="Interview question"/></label>
                <label>Target role<input value={answerForm.target_role} onChange={e=>setAnswerForm({...answerForm,target_role:e.target.value})} placeholder="Optional"/></label>
                <label>Your answer<textarea required rows={4} value={answerForm.answer} onChange={e=>setAnswerForm({...answerForm,answer:e.target.value})} placeholder="Use a clear situation, action and result structure…"/></label>
                <button className="button button-dark jobs-save" disabled={busy}>{busy ? "Saving…" : editingAnswer ? "Update answer ↗" : "Save answer ↗"}</button>
              </form>
              {answers.length>0 && <div className="answer-list">{answers.map(item=><article className="answer-card" key={item.id}><b>{item.question}</b>{item.target_role && <span>{item.target_role}</span>}<p>{item.answer}</p><div className="job-card-actions"><button onClick={()=>{setEditingAnswer(item.id);setAnswerForm({question:item.question,answer:item.answer,target_role:item.target_role||""});}}>Edit</button><button onClick={()=>void deleteAnswer(item)}>Delete</button></div></article>)}</div>}
            </div>
          </section>
        </div>
      </section>
    </main>
  </div>;
}
