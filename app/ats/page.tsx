"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type ResumeData={name?:string;title?:string;email?:string;phone?:string;location?:string;summary?:string;experience?:string;education?:string;skills?:string;experienceEntries?:string[];educationEntries?:string[]};
type ResumeOption={id:string;name:string;template:string;data:ResumeData};
type Analysis={score:number;keywordScore:number;sectionScore:number;lengthScore:number;impactScore:number;wordCount:number;matched:string[];missing:string[];suggestions:string[]};
const stopWords=new Set("about above after again against all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most my myself no nor not of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up very was we were what when where which while who whom why will with you your yours yourself yourselves role company job work team experience skills ability strong including required preferred responsible".split(" "));
const words=(value:string)=>value.toLowerCase().match(/[a-z][a-z0-9+#.-]{2,}/g)||[];
function resumeToText(data:ResumeData){
  const experience=data.experienceEntries?.filter(Boolean).join("\n\n")||data.experience||"";
  const education=data.educationEntries?.filter(Boolean).join("\n\n")||data.education||"";
  return [
    data.name||"",data.title||"",data.email||"",data.phone||"",data.location||"",
    data.summary?"PROFESSIONAL SUMMARY\n"+data.summary:"",
    experience?"PROFESSIONAL EXPERIENCE\n"+experience:"",
    education?"EDUCATION\n"+education:"",
    data.skills?"SKILLS\n"+data.skills:"",
  ].filter(Boolean).join("\n\n");
}
function analyze(resume:string,job:string):Analysis{
  const frequency=new Map<string,number>();
  for(const token of words(job)){if(!stopWords.has(token))frequency.set(token,(frequency.get(token)||0)+1);}
  const keywords=[...frequency.entries()].sort((a,b)=>b[1]-a[1]).slice(0,25).map(([word])=>word);
  const resumeWords=new Set(words(resume));
  const matched=keywords.filter(word=>resumeWords.has(word));
  const missing=keywords.filter(word=>!resumeWords.has(word));
  const keywordScore=keywords.length?Math.round(matched.length/keywords.length*100):0;
  const checks=[/summary|profile|objective/i,/experience|employment|professional history/i,/education|academic/i,/skills|technical skills/i];
  const sectionScore=Math.round(checks.filter(rule=>rule.test(resume)).length/4*100);
  const wordCount=words(resume).length;
  const lengthScore=wordCount>=300&&wordCount<=900?100:wordCount>=180&&wordCount<=1200?70:wordCount>0?40:0;
  const metrics=(resume.match(/\b\d+(?:[.,]\d+)?\s?%|\$\s?\d+|\b\d+\s?(?:users|clients|projects|servers|tickets|hours|days|weeks|months|years)\b/gi)||[]).length;
  const impactScore=Math.min(100,metrics*25);
  const score=Math.round(keywordScore*.55+sectionScore*.25+lengthScore*.1+impactScore*.1);
  const suggestions:string[]=[];
  if(missing.length)suggestions.push("Add relevant terms only where they truthfully match your experience. Prioritise: "+missing.slice(0,6).join(", ")+".");
  if(sectionScore<100)suggestions.push("Use clear, standard headings for summary, experience, education and skills.");
  if(lengthScore<70)suggestions.push("Add enough relevant detail to explain your recent experience without padding the document.");
  if(impactScore<50)suggestions.push("Strengthen experience bullets with measurable outcomes, scale or service improvements where accurate.");
  if(!suggestions.length)suggestions.push("Your draft covers the main checks. Tailor the wording to the role and proofread before sending.");
  return {score,keywordScore,sectionScore,lengthScore,impactScore,wordCount,matched,missing,suggestions};
}

export default function ATSPage(){
  const [resumes,setResumes]=useState<ResumeOption[]>([]);
  const [selectedId,setSelectedId]=useState("");
  const [resumeText,setResumeText]=useState("");
  const [jobDescription,setJobDescription]=useState("");
  const [result,setResult]=useState<Analysis|null>(null);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);
  const load=useCallback(async()=>{
    try{
      const supabase=createClient();
      const {data:{user},error:authError}=await supabase.auth.getUser();
      if(authError)throw authError;
      if(!user)throw new Error("Please sign in to use the ATS analyzer.");
      const {data,error:queryError}=await supabase.from("resumes").select("id,name,template,data").eq("user_id",user.id).order("updated_at",{ascending:false});
      if(queryError)throw queryError;
      const items=(data||[]) as ResumeOption[];
      setResumes(items);
      if(items[0]){setSelectedId(items[0].id);setResumeText(resumeToText(items[0].data||{}));}
    }catch(err){setError(err instanceof Error?err.message:"Could not load saved resumes.");}
    finally{setLoading(false);}
  },[]);
  useEffect(()=>{void load();},[load]);
  const selectResume=(id:string)=>{setSelectedId(id);const item=resumes.find(x=>x.id===id);if(item)setResumeText(resumeToText(item.data||{}));setResult(null);};
  const runAnalysis=()=>{setError("");if(!resumeText.trim()||!jobDescription.trim()){setError("Add resume content and the target job description first.");return;}setResult(analyze(resumeText,jobDescription));};
  const scoreLabel=useMemo(()=>!result?"":result.score>=80?"Strong alignment":result.score>=60?"Moderate alignment":"Needs tailoring",[result]);
  return <div className="app-shell">
    <aside className="sidebar"><Link href="/" className="brand side-brand"><span className="brand-mark">F</span><span>FOGE<span className="brand-light"> STUDIO</span></span></Link><div className="side-label">WORKSPACE</div><Link className="side-link" href="/dashboard"><span>▦</span> Overview</Link><Link className="side-link" href="/templates"><span>▤</span> Resume templates</Link><Link className="side-link" href="/builder"><span>✎</span> Resume builder</Link><div className="side-label side-gap">CAREER TOOLS</div><Link className="side-link" href="/jobs"><span>⌕</span> Job tracker</Link><Link className="side-link" href="/interview"><span>✳</span> Interview prep</Link><Link className="side-link" href="/career"><span>◎</span> Career goals</Link><Link className="side-link" href="/cover-letters"><span>▤</span> Cover letters</Link><Link className="side-link active" href="/ats"><span>⌁</span> ATS analyzer</Link><div className="sidebar-bottom"><div className="help-card"><b>Make the match clearer.</b><p>Compare your resume against the role requirements.</p><Link href="/builder">Improve your resume ↗</Link></div><div className="profile-mini"><span>F</span><div><b>FOGE Workspace</b><small>Personal workspace</small></div></div></div></aside>
    <main className="dashboard-main"><header className="dash-top"><div className="breadcrumb">Workspace <span>/</span> ATS analyzer</div><Link className="text-link" href="/dashboard">Back to overview →</Link></header>
      <section className="dash-content ats-content"><div className="welcome-row"><div><div className="eyebrow">RESUME MATCH ANALYSIS</div><h1>Make your relevance obvious.</h1><p>Compare resume wording and structure with a target job description.</p></div></div>
        <div className="ats-disclaimer">This is a transparent, rule-based estimate, not a real ATS vendor score or a guarantee of selection. Different hiring systems rank documents differently.</div>
        {error&&<p className="jobs-message error" role="alert">{error}</p>}
        <div className="ats-input-grid">
          <section className="jobs-form-card"><div className="jobs-form-heading"><div><div className="eyebrow">YOUR RESUME</div><h2>Resume content</h2></div></div>
            {loading?<p className="reminder-empty">Loading your saved resumes…</p>:<label className="ats-select-label">Load a saved resume<select value={selectedId} onChange={e=>selectResume(e.target.value)}><option value="">Select a saved resume</option>{resumes.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
            <textarea className="ats-textarea" rows={18} value={resumeText} onChange={e=>{setResumeText(e.target.value);setResult(null);}} placeholder="Paste your resume text here or load a saved resume…"/>
            <div className="ats-word-count">{words(resumeText).length} words</div>
          </section>
          <section className="jobs-form-card"><div className="jobs-form-heading"><div><div className="eyebrow">TARGET ROLE</div><h2>Job description</h2></div></div>
            <textarea className="ats-textarea" rows={23} value={jobDescription} onChange={e=>{setJobDescription(e.target.value);setResult(null);}} placeholder="Paste the job description, including responsibilities and requirements…"/>
            <button className="button button-primary jobs-save" onClick={runAnalysis}>Analyze match ↗</button>
          </section>
        </div>
        {result&&<section className="ats-results">
          <div className="ats-score-card"><div><div className="eyebrow">MATCH ESTIMATE</div><h2>{scoreLabel}</h2><p>Based on keywords, sections, length and measurable evidence.</p></div><div className="ats-score-ring"><b>{result.score}</b><span>/ 100</span></div></div>
          <div className="ats-breakdown">{[{label:"Keyword alignment",value:result.keywordScore},{label:"Section coverage",value:result.sectionScore},{label:"Length balance",value:result.lengthScore},{label:"Measurable evidence",value:result.impactScore}].map(item=><article className="ats-breakdown-item" key={item.label}><div><span>{item.label}</span><b>{item.value}%</b></div><div className="career-progress-track"><i style={{width:item.value+"%"}}/></div></article>)}</div>
          <div className="ats-keywords-grid"><article className="jobs-list-panel"><h2>Matched terms</h2><div className="ats-chip-list">{result.matched.length?result.matched.map(x=><span className="ats-chip matched" key={x}>{x}</span>):<p>No target keywords matched yet.</p>}</div></article><article className="jobs-list-panel"><h2>Terms to review</h2><div className="ats-chip-list">{result.missing.length?result.missing.slice(0,15).map(x=><span className="ats-chip missing" key={x}>{x}</span>):<p>No missing terms in the sampled keyword set.</p>}</div></article></div>
          <article className="jobs-list-panel ats-suggestions"><h2>Practical improvements</h2><ul>{result.suggestions.map(item=><li key={item}>{item}</li>)}</ul><p>Analysis used {result.wordCount} resume words and the 25 most frequent non-generic terms from the job description.</p></article>
        </section>}
      </section>
    </main>
  </div>;
}
