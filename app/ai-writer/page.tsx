"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type ResumeData={name?:string;title?:string;email?:string;phone?:string;location?:string;summary?:string;experience?:string;education?:string;skills?:string;experienceEntries?:string[];educationEntries?:string[]};
type ResumeOption={id:string;name:string;data:ResumeData};
type Task="summary"|"experience"|"skills"|"cover_letter";
const tasks:{value:Task;label:string;description:string}[]=[
 {value:"summary",label:"Professional summary",description:"Create a focused introduction for the target role."},
 {value:"experience",label:"Experience bullets",description:"Make existing responsibilities clearer and more outcome-focused."},
 {value:"skills",label:"Skills section",description:"Organise skills already present in your source resume."},
 {value:"cover_letter",label:"Cover letter",description:"Draft a tailored letter using your resume and the job description."},
];
function toText(data:ResumeData){
 return [data.name,data.title,data.email,data.phone,data.location,data.summary?"PROFESSIONAL SUMMARY\n"+data.summary:"",data.experienceEntries?.length?"EXPERIENCE\n"+data.experienceEntries.join("\n\n"):data.experience?"EXPERIENCE\n"+data.experience:"",data.educationEntries?.length?"EDUCATION\n"+data.educationEntries.join("\n\n"):data.education?"EDUCATION\n"+data.education:"",data.skills?"SKILLS\n"+data.skills:""].filter(Boolean).join("\n\n");
}
export default function AIWriterPage(){
 const [resumes,setResumes]=useState<ResumeOption[]>([]);
 const [selectedId,setSelectedId]=useState("");
 const [task,setTask]=useState<Task>("summary");
 const [source,setSource]=useState("");
 const [jobDescription,setJobDescription]=useState("");
 const [output,setOutput]=useState("");
 const [model,setModel]=useState("");
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [aiWriterEnabled,setAiWriterEnabled]=useState<boolean|null>(null);
 const load=useCallback(async()=>{
  try{
   const supabase=createClient();
   const {data:{user},error:authError}=await supabase.auth.getUser();
   if(authError)throw authError;
   if(!user)throw new Error("Please sign in to use FOGE AI Writer.");
   const {data,error:queryError}=await supabase.from("resumes").select("id,name,data").eq("user_id",user.id).order("updated_at",{ascending:false});
   if(queryError)throw queryError;
   const items=(data||[]) as ResumeOption[];setResumes(items);
   if(items[0]){setSelectedId(items[0].id);setSource(toText(items[0].data||{}));}
  }catch(err){setError(err instanceof Error?err.message:"Could not load your resumes.");}
  finally{setLoading(false);}
 },[]);
 useEffect(()=>{void load();},[load]);
 useEffect(()=>{
  let active=true;
  fetch("/api/subscription/config",{cache:"no-store"})
   .then(async response=>response.ok?response.json():null)
   .then(config=>{if(active)setAiWriterEnabled(config?.aiWriterEnabled===true);})
   .catch(()=>{if(active)setAiWriterEnabled(false);});
  return()=>{active=false;};
 },[]);
 const selectResume=(id:string)=>{setSelectedId(id);const item=resumes.find(x=>x.id===id);if(item)setSource(toText(item.data||{}));setOutput("");setError("");};
 const generate=async()=>{
  setError("");setNotice("");setOutput("");
  if(source.trim().length<30){setError("Add at least 30 characters of resume content before generating.");return;}
  if(task==="cover_letter"&&!jobDescription.trim()){setError("Add the target job description for a tailored cover letter.");return;}
  setBusy(true);
  try{
   const response=await fetch("/api/ai/resume",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({task,text:source,jobDescription})});
   let data:{error?:string;output?:string;model?:string};
   try{data=await response.json() as {error?:string;output?:string;model?:string};}
   catch{throw new Error("The AI service returned an unexpected response. Please try again later.");}
   if(!response.ok)throw new Error(typeof data.error==="string"?data.error:"Generation failed. Please try again.");
   if(typeof data.output!=="string"||!data.output.trim())throw new Error("The AI service returned an empty response. Please try again.");
   setOutput(data.output.trim());setModel(typeof data.model==="string"&&data.model?data.model:"FOGE AI");
  }catch(err){setError(err instanceof Error?err.message:"Could not generate content. Please try again.");}
  finally{setBusy(false);}
 };
 const copy=async()=>{try{await navigator.clipboard.writeText(output);setNotice("Generated content copied.");}catch{setError("Clipboard access is unavailable in this browser.");}};
 const activeTask=tasks.find(x=>x.value===task)!;
 return <div className="app-shell">
  <aside className="sidebar"><Link href="/" className="brand side-brand"><span className="brand-mark">F</span><span>FOGE<span className="brand-light"> STUDIO</span></span></Link><div className="side-label">WORKSPACE</div><Link className="side-link" href="/dashboard"><span>▦</span> Overview</Link><Link className="side-link" href="/templates"><span>▤</span> Resume templates</Link><Link className="side-link" href="/builder"><span>✎</span> Resume builder</Link><div className="side-label side-gap">CAREER TOOLS</div><Link className="side-link" href="/jobs"><span>⌕</span> Job tracker</Link><Link className="side-link" href="/interview"><span>✳</span> Interview prep</Link><Link className="side-link" href="/career"><span>◎</span> Career goals</Link><Link className="side-link" href="/cover-letters"><span>▤</span> Cover letters</Link><Link className="side-link" href="/ats"><span>⌁</span> ATS analyzer</Link><Link className="side-link active" href="/ai-writer"><span>✧</span> AI writer</Link><div className="sidebar-bottom"><div className="help-card"><b>Keep it honest. Make it sharper.</b><p>Improve the wording without inventing experience.</p><Link href="/ats">Check job alignment ↗</Link></div><div className="profile-mini"><span>F</span><div><b>FOGE Workspace</b><small>Personal workspace</small></div></div></div></aside>
  <main className="dashboard-main"><header className="dash-top"><div className="breadcrumb">Workspace <span>/</span> AI resume writer</div><Link className="text-link" href="/dashboard">Back to overview →</Link></header>
   <section className="dash-content ai-writer-content"><div className="welcome-row"><div><div className="eyebrow">FOGE AI WRITING ASSISTANT</div><h1>Sharper writing. Your real experience.</h1><p>Rewrite and tailor resume content while keeping your facts intact.</p></div></div>
    <div className="ai-truth-note">{aiWriterEnabled === false ? "AI writing is temporarily unavailable while we finish setup. You can still build, edit and export resumes." : aiWriterEnabled === null ? "Checking AI writing availability…" : "Each account has a 20-request daily limit. Review generated content carefully before using it."}</div>
    <div className="ai-writer-grid">
     <section className="jobs-form-card"><div className="jobs-form-heading"><div><div className="eyebrow">WRITING TASK</div><h2>Choose what to improve</h2></div></div>
      <div className="ai-task-list">{tasks.map(item=><button key={item.value} className={task===item.value?"selected":""} onClick={()=>{setTask(item.value);setOutput("");}}><b>{item.label}</b><span>{item.description}</span></button>)}</div>
      <label className="ai-select-label">Load a saved resume<select value={selectedId} onChange={e=>selectResume(e.target.value)}><option value="">Select a saved resume</option>{resumes.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      {loading&&<p className="reminder-empty">Loading saved resumes…</p>}
      <label className="ai-field-label">Source resume content<textarea rows={13} value={source} onChange={e=>setSource(e.target.value)} placeholder="Load a saved resume or paste the content you want to improve…"/></label>
      {task==="cover_letter"&&<label className="ai-field-label">Target job description<textarea rows={9} value={jobDescription} onChange={e=>setJobDescription(e.target.value)} placeholder="Paste the job description to tailor the cover letter…"/></label>}
      <div className="ai-task-description">{activeTask.description}</div>
      <button className="button button-primary jobs-save" onClick={()=>void generate()} disabled={busy||loading||source.trim().length<30||aiWriterEnabled!==true}>{busy?"Generating…":"Generate with FOGE AI ↗"}</button>
      {error&&<p className="jobs-message error" role="alert">{error}</p>}
     </section>
     <section className="jobs-list-panel ai-output-panel"><div className="dash-section-head"><div><h2>Generated content</h2><p>{model?"Routed model: "+model:"Your result will appear here."}</p></div>{output&&<button className="text-link" onClick={()=>void copy()}>Copy text</button>}</div>
      {notice&&<p className="jobs-message success" role="status">{notice}</p>}
      {output?<div className="ai-output"><pre>{output}</pre><p>Review every detail before using it. The assistant is instructed not to invent achievements, qualifications or metrics.</p></div>:<div className="empty-state jobs-empty"><div className="empty-icon">✧</div><h3>Your improved content will appear here.</h3><p>Review every suggestion before adding it to your resume or cover letter.</p></div>}
     </section>
    </div>
   </section>
  </main>
 </div>;
}
