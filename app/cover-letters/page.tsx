"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

type Letter = { id:string; title:string; company:string; target_role:string; job_url:string|null; content:string; updated_at:string };
type LetterForm = { title:string; company:string; target_role:string; job_url:string; content:string };
const empty:LetterForm={title:"",company:"",target_role:"",job_url:"",content:""};

export default function CoverLettersPage(){
  const [letters,setLetters]=useState<Letter[]>([]);
  const [form,setForm]=useState<LetterForm>(empty);
  const [userId,setUserId]=useState<string|null>(null);
  const [editingId,setEditingId]=useState<string|null>(null);
  const [search,setSearch]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  const load=useCallback(async()=>{
    try{
      const supabase=createClient();
      const {data:{user},error:authError}=await supabase.auth.getUser();
      if(authError)throw authError;
      if(!user)throw new Error("Please sign in to access your cover letters.");
      setUserId(user.id);
      const {data,error:queryError}=await supabase.from("cover_letters").select("*").eq("user_id",user.id).order("updated_at",{ascending:false});
      if(queryError)throw queryError;
      setLetters((data||[]) as Letter[]);
    }catch(err){setError(err instanceof Error?err.message:"Could not load cover letters.");}
  },[]);
  useEffect(()=>{void load();},[load]);

  const filtered=useMemo(()=>{
    const term=search.trim().toLowerCase();
    return term?letters.filter(x=>(x.title+" "+x.company+" "+x.target_role).toLowerCase().includes(term)):letters;
  },[letters,search]);

  const startNew=()=>{setForm(empty);setEditingId(null);setError("");setNotice("");};
  const edit=(item:Letter)=>{setEditingId(item.id);setForm({title:item.title,company:item.company,target_role:item.target_role,job_url:item.job_url||"",content:item.content});setError("");setNotice("");};
  const save=async(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();if(!userId)return;setBusy(true);setError("");setNotice("");
    try{
      const supabase=createClient();
      const payload={user_id:userId,title:form.title.trim(),company:form.company.trim(),target_role:form.target_role.trim(),job_url:form.job_url.trim()||null,content:form.content,updated_at:new Date().toISOString()};
      const result=editingId
        ? await supabase.from("cover_letters").update(payload).eq("id",editingId).eq("user_id",userId).select().single()
        : await supabase.from("cover_letters").insert(payload).select().single();
      if(result.error)throw result.error;
      const item=result.data as Letter;
      setLetters(current=>[item,...current.filter(x=>x.id!==item.id)]);
      setEditingId(item.id);setNotice(editingId?"Cover letter updated.":"Cover letter saved.");
    }catch(err){setError(err instanceof Error?err.message:"Could not save this cover letter.");}
    finally{setBusy(false);}
  };
  const remove=async(item:Letter)=>{
    if(!window.confirm("Delete cover letter: "+item.title+"?"))return;
    const supabase=createClient();const {error:deleteError}=await supabase.from("cover_letters").delete().eq("id",item.id).eq("user_id",userId);
    if(deleteError){setError(deleteError.message);return;}
    setLetters(current=>current.filter(x=>x.id!==item.id));if(editingId===item.id)startNew();
  };
  const copy=async()=>{try{await navigator.clipboard.writeText(form.content);setNotice("Letter copied to clipboard.");}catch{setError("Clipboard access is unavailable in this browser.");}};

  return <div className="app-shell">
    <aside className="sidebar">
      <Link href="/" className="brand side-brand"><span className="brand-mark">F</span><span>FOGE<span className="brand-light"> STUDIO</span></span></Link>
      <div className="side-label">WORKSPACE</div><Link className="side-link" href="/dashboard"><span>▦</span> Overview</Link><Link className="side-link" href="/templates"><span>▤</span> Resume templates</Link><Link className="side-link" href="/builder"><span>✎</span> Resume builder</Link>
      <div className="side-label side-gap">CAREER TOOLS</div><Link className="side-link" href="/jobs"><span>⌕</span> Job tracker</Link><Link className="side-link" href="/interview"><span>✳</span> Interview prep</Link><Link className="side-link" href="/career"><span>◎</span> Career goals</Link><Link className="side-link active" href="/cover-letters"><span>▤</span> Cover letters</Link><Link className="side-link" href="/ats"><span>⌁</span> ATS analyzer</Link><Link className="side-link" href="/ai-writer"><span>✧</span> AI writer</Link>
      <div className="sidebar-bottom"><div className="help-card"><b>Make your introduction count.</b><p>Keep tailored letters ready for each opportunity.</p><Link href="/jobs">View your applications ↗</Link></div><div className="profile-mini"><span>F</span><div><b>FOGE Workspace</b><small>Personal workspace</small></div></div></div>
    </aside>
    <main className="dashboard-main">
      <header className="dash-top"><div className="breadcrumb">Workspace <span>/</span> Cover letters</div><Link className="text-link" href="/dashboard">Back to overview →</Link></header>
      <section className="dash-content cover-content">
        <div className="welcome-row"><div><div className="eyebrow">APPLICATION DOCUMENTS</div><h1>Write with purpose.</h1><p>Draft, tailor and keep each cover letter alongside your career applications.</p></div><button className="button button-primary" onClick={startNew}>＋ New letter</button></div>
        <div className="cover-layout">
          <section className="jobs-form-card cover-editor">
            <div className="jobs-form-heading"><div><div className="eyebrow">{editingId?"EDIT SAVED LETTER":"LETTER EDITOR"}</div><h2>{editingId?"Refine your letter":"Create a cover letter"}</h2></div>{editingId&&<button type="button" className="text-link" onClick={startNew}>New draft</button>}</div>
            <form className="jobs-form" onSubmit={save}>
              <label>Document title<input required maxLength={140} value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="e.g. IT Administrator · ABC Ltd"/></label>
              <div className="jobs-form-pair"><label>Company<input value={form.company} onChange={e=>setForm({...form,company:e.target.value})} placeholder="Company name"/></label><label>Target role<input value={form.target_role} onChange={e=>setForm({...form,target_role:e.target.value})} placeholder="Job title"/></label></div>
              <label>Job description link<input type="url" value={form.job_url} onChange={e=>setForm({...form,job_url:e.target.value})} placeholder="https://…"/></label>
              <label>Letter content<textarea className="cover-letter-textarea" required rows={17} value={form.content} onChange={e=>setForm({...form,content:e.target.value})} placeholder={"Dear Hiring Manager,\n\nI am writing to express my interest in the [Role] position at [Company].\n\nExplain why your experience matches the role. Include one or two relevant achievements and connect them to the employer's needs.\n\nThank you for your consideration. I would welcome the opportunity to discuss how I can contribute.\n\nSincerely,\n[Your name]"}/></label>
              {error&&<p className="jobs-message error" role="alert">{error}</p>}{notice&&<p className="jobs-message success" role="status">{notice}</p>}
              <div className="cover-actions"><button className="button button-primary" disabled={busy}>{busy?"Saving…":editingId?"Update letter ↗":"Save letter ↗"}</button><button type="button" className="button button-outline" onClick={()=>void copy()} disabled={!form.content}>Copy text</button></div>
            </form>
          </section>
          <section className="jobs-list-panel cover-library">
            <div className="dash-section-head"><div><h2>Your letter library</h2><p>{letters.length} saved document{letters.length===1?"":"s"}</p></div></div>
            <input className="cover-search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by title, company or role" aria-label="Search cover letters"/>
            {filtered.length===0?<div className="empty-state jobs-empty"><h3>{letters.length?"No letters match.":"Your library is empty."}</h3><p>Save a tailored letter to keep it here for future applications.</p></div>:<div className="cover-list">{filtered.map(item=><article className={"cover-list-item "+(editingId===item.id?"selected":"")} key={item.id}><button className="cover-list-select" onClick={()=>edit(item)}><b>{item.title}</b><span>{item.company||"Company not set"}{item.target_role?" · "+item.target_role:""}</span><small>Updated {new Date(item.updated_at).toLocaleDateString()}</small></button><button className="milestone-delete" onClick={()=>void remove(item)} aria-label={"Delete "+item.title}>×</button></article>)}</div>}
            <p className="reminder-disclaimer">This editor stores your writing. AI-generated cover letter drafting and job-description matching are separate future features.</p>
          </section>
        </div>
      </section>
    </main>
  </div>;
}
