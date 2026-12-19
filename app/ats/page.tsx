"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { analyzeATS, type ATSAnalysis } from "@/lib/ats";

type ResumeData = {
  name?: string; title?: string; email?: string; phone?: string; location?: string;
  summary?: string; experience?: string; education?: string; skills?: string;
  experienceEntries?: string[]; educationEntries?: string[];
};
type ResumeOption = { id: string; name: string; template: string; data: ResumeData };

function resumeToText(data: ResumeData): string {
  return [data.name, data.title, data.email, data.phone, data.location, data.summary,
    ...(data.experienceEntries || []), data.experience,
    ...(data.educationEntries || []), data.education, data.skills]
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
    .join("\n\n");
}

function words(value: string): string[] {
  return value.trim() ? value.trim().split(/\s+/) : [];
}

const scoreRows = [
  { key: "keywordScore" as const, label: "Keyword alignment", shortLabel: "Job keywords" },
  { key: "sectionScore" as const, label: "Resume structure", shortLabel: "Sections" },
  { key: "lengthScore" as const, label: "Content length", shortLabel: "Length" },
  { key: "impactScore" as const, label: "Measurable achievements", shortLabel: "Impact" }
];

export default function ATSPage() {
  const [resumes, setResumes] = useState<ResumeOption[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [result, setResult] = useState<ATSAnalysis | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadedName, setUploadedName] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error("Please sign in to use the ATS analyzer.");
      const { data, error: queryError } = await supabase.from("resumes")
        .select("id,name,template,data").eq("user_id", user.id).order("updated_at", { ascending: false });
      if (queryError) throw queryError;
      const items = (data || []) as ResumeOption[];
      setResumes(items);
      if (items[0]) {
        setSelectedId(items[0].id);
        setResumeText(resumeToText(items[0].data || {}));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load saved resumes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const selectResume = (id: string) => {
    setSelectedId(id);
    const item = resumes.find((resume) => resume.id === id);
    if (item) {
      setResumeText(resumeToText(item.data || {}));
      setUploadedName("");
    }
    setResult(null);
    setError("");
  };

  const processFile = async (file?: File) => {
    if (!file) return;
    setError("");
    setResult(null);
    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    try {
      const response = await fetch("/api/ats/extract", { method: "POST", body: formData });
      const payload = await response.json() as { text?: string; error?: string; fileName?: string; truncated?: boolean };
      if (!response.ok || !payload.text) throw new Error(payload.error || "Could not extract text from this resume.");
      setResumeText(payload.text);
      setSelectedId("");
      setUploadedName(payload.fileName || file.name);
      if (payload.truncated) setError("The document was long, so only the first 60,000 characters were loaded for analysis.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Resume upload failed. Please try again.");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const runAnalysis = () => {
    setError("");
    if (!resumeText.trim()) {
      setError("Upload a PDF/DOCX resume, load a saved resume, or paste your resume text first.");
      return;
    }
    setResult(analyzeATS(resumeText, jobDescription));
  };

  const scoreLabel = useMemo(() => !result ? "" :
    result.score >= 80 ? "Strong resume foundation" :
    result.score >= 60 ? "Good start, with room to improve" : "Several areas need attention", [result]);

  const scoreColor = result && result.score >= 80 ? "#27816c" : result && result.score >= 60 ? "#b27a36" : "#b65d58";
  const circumference = 2 * Math.PI * 46;
  const scoreOffset = result ? circumference * (1 - result.score / 100) : circumference;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link href="/" className="brand side-brand"><span className="brand-mark">F</span><span>FOGE<span className="brand-light"> STUDIO</span></span></Link>
        <div className="side-label">WORKSPACE</div>
        <Link className="side-link" href="/dashboard"><span>▦</span> Overview</Link>
        <Link className="side-link" href="/templates"><span>▤</span> Resume templates</Link>
        <Link className="side-link" href="/builder"><span>✎</span> Resume builder</Link>
        <div className="side-label side-gap">CAREER TOOLS</div>
        <Link className="side-link" href="/jobs"><span>⌕</span> Job tracker</Link>
        <Link className="side-link" href="/interview"><span>✳</span> Interview prep</Link>
        <Link className="side-link" href="/career"><span>◎</span> Career goals</Link>
        <Link className="side-link" href="/cover-letters"><span>▤</span> Cover letters</Link>
        <Link className="side-link active" href="/ats"><span>⌁</span> ATS analyzer</Link>
        <Link className="side-link" href="/ai-writer"><span>✧</span> AI writer</Link>
        <div className="sidebar-bottom">
          <div className="help-card"><b>Make the match clearer.</b><p>Find resume gaps before you apply.</p><Link href="/builder">Improve your resume ↗</Link></div>
          <div className="profile-mini"><span>F</span><div><b>FOGE Workspace</b><small>Personal workspace</small></div></div>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dash-top"><div className="breadcrumb">Workspace <span>/</span> ATS analyzer</div><Link className="text-link" href="/dashboard">Back to overview →</Link></header>
        <section className="dash-content ats-content">
          <div className="welcome-row"><div><div className="eyebrow">RESUME MATCH ANALYSIS</div><h1>Make your relevance obvious.</h1><p>Upload your resume to find structural gaps, missing details and job-match opportunities.</p></div></div>
          <div className="ats-disclaimer">Your document is processed to extract text for this analysis and is not saved by the upload endpoint. This is a transparent, rule-based estimate, not a real ATS vendor score or a hiring guarantee. Scanned image-only PDFs are not supported yet.</div>
          {error && <p className="jobs-message error" role="alert">{error}</p>}

          <div className="ats-input-grid">
            <section className="jobs-form-card">
              <div className="jobs-form-heading"><div><div className="eyebrow">STEP 01 · YOUR RESUME</div><h2>Upload or choose a resume</h2></div></div>
              <div className={`ats-upload-zone ${dragging ? "is-dragging" : ""} ${uploading ? "is-uploading" : ""}`}
                onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => { event.preventDefault(); setDragging(false); void processFile(event.dataTransfer.files[0]); }}>
                <div className="ats-upload-icon">↑</div>
                <b>{uploading ? "Reading your resume…" : "Drop your resume here"}</b>
                <span>PDF or DOCX · Maximum 10 MB</span>
                <button type="button" className="button button-secondary ats-upload-button" disabled={uploading} onClick={() => fileInput.current?.click()}>
                  {uploading ? "Uploading…" : "Browse files"}
                </button>
                <input ref={fileInput} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden onChange={(event) => void processFile(event.target.files?.[0])} />
              </div>
              {uploadedName && <div className="ats-uploaded-file"><span>✓</span><div><b>{uploadedName}</b><small>Text extracted and ready to analyze</small></div><button type="button" onClick={() => { setResumeText(""); setUploadedName(""); setResult(null); }}>Remove</button></div>}
              {loading ? <p className="reminder-empty">Loading saved resumes…</p> : resumes.length > 0 && <label className="ats-select-label">Or load a saved resume<select value={selectedId} onChange={(event) => selectResume(event.target.value)}><option value="">Select a saved resume</option>{resumes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
              <div className="ats-manual-divider"><span>OR PASTE RESUME TEXT</span></div>
              <textarea className="ats-textarea" rows={12} value={resumeText} onChange={(event) => { setResumeText(event.target.value); setSelectedId(""); setUploadedName(""); setResult(null); }} placeholder="Your extracted resume text will appear here. You can also paste it directly…" />
              <div className="ats-word-count">{words(resumeText).length} words · {resumeText.length.toLocaleString()} characters</div>
            </section>

            <section className="jobs-form-card">
              <div className="jobs-form-heading"><div><div className="eyebrow">STEP 02 · OPTIONAL TARGET ROLE</div><h2>Job description</h2></div></div>
              <p className="ats-field-help">Add the job description for a targeted keyword-match score. Leave it blank for a general resume quality check.</p>
              <textarea className="ats-textarea ats-job-textarea" rows={23} value={jobDescription} onChange={(event) => { setJobDescription(event.target.value); setResult(null); }} placeholder="Paste the job description, responsibilities and requirements here…" />
              <button className="button button-primary jobs-save" disabled={uploading || !resumeText.trim()} onClick={runAnalysis}>Analyze my resume ↗</button>
              <p className="ats-action-note">No job description? No problem. The analyzer will still review your resume structure, length, skills visibility and measurable achievements.</p>
            </section>
          </div>

          {result && <section className="ats-results" aria-live="polite">
            <div className="ats-result-heading"><div><div className="eyebrow">YOUR ATS REPORT</div><h2>Resume analysis results</h2><p>{result.hasJobDescription ? "Resume quality and target-role alignment" : "General resume quality and structure review"}</p></div><button type="button" className="button button-secondary" onClick={() => { setResult(null); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Analyze another version</button></div>
            <div className="ats-results-overview">
              <article className="ats-score-card">
                <div className="ats-score-copy"><div className="eyebrow">OVERALL SCORE</div><h3>{scoreLabel}</h3><p>{result.hasJobDescription ? "Estimated alignment with your target role." : "A general quality score based on resume content and structure."}</p><span className="ats-score-footnote">Heuristic score · Not an employer ATS score</span></div>
                <div className="ats-score-chart" role="img" aria-label={`Overall resume score: ${result.score} out of 100`}>
                  <svg viewBox="0 0 112 112" aria-hidden="true"><circle className="ats-chart-track" cx="56" cy="56" r="46" /><circle className="ats-chart-value" cx="56" cy="56" r="46" stroke={scoreColor} strokeDasharray={circumference} strokeDashoffset={scoreOffset} /></svg>
                  <div className="ats-score-number"><b>{result.score}</b><span>/ 100</span></div>
                </div>
              </article>
              <article className="ats-breakdown-card">
                <div className="ats-panel-heading"><h3>Score breakdown</h3><span>By category</span></div>
                {scoreRows.map((item) => <div className="ats-breakdown-item" key={item.key}>
                  <div><span>{result.hasJobDescription ? item.label : item.key === "keywordScore" ? "Skills visibility" : item.label}</span><b>{result[item.key]}%</b></div>
                  <div className="ats-bar-track"><i style={{ width: result[item.key] + "%", background: result[item.key] >= 75 ? "#398d77" : result[item.key] >= 50 ? "#c18a45" : "#bd6a62" }} /></div>
                </div>)}
              </article>
            </div>

            <div className="ats-issue-summary"><b>{result.issues.filter((issue) => issue.severity === "high").length} high priority</b><span>·</span><b>{result.issues.filter((issue) => issue.severity === "medium").length} medium priority</b><span>·</span><b>{result.issues.filter((issue) => issue.severity === "low").length} review notes</b><span className="ats-words-reviewed">{result.wordCount} words reviewed</span></div>
            <article className="jobs-list-panel ats-issues-panel">
              <div className="ats-panel-heading"><div><h3>What needs improvement</h3><p>Specific issues detected in your resume and how to fix them.</p></div><span>{result.issues.length} findings</span></div>
              <div className="ats-issue-list">{result.issues.map((issue, index) => <div className="ats-issue" key={issue.title}>
                <div className="ats-issue-marker">{String(index + 1).padStart(2, "0")}</div>
                <div className="ats-issue-content"><div className="ats-issue-top"><span className="ats-issue-category">{issue.category}</span><span className={`ats-severity severity-${issue.severity}`}>{issue.severity === "high" ? "High priority" : issue.severity === "medium" ? "Needs attention" : "Review"}</span></div><h4>{issue.title}</h4><p>{issue.detail}</p><div className="ats-recommendation"><b>How to improve</b><span>{issue.recommendation}</span></div></div>
              </div>)}</div>
            </article>

            {result.hasJobDescription && <div className="ats-keywords-grid">
              <article className="jobs-list-panel"><h3>Matched terms <span className="ats-count-pill">{result.matched.length}</span></h3><div className="ats-chip-list">{result.matched.length ? result.matched.map((term) => <span className="ats-chip matched" key={term}>{term}</span>) : <p>No target keywords matched yet.</p>}</div></article>
              <article className="jobs-list-panel"><h3>Terms to review <span className="ats-count-pill">{result.missing.length}</span></h3><div className="ats-chip-list">{result.missing.length ? result.missing.slice(0, 20).map((term) => <span className="ats-chip missing" key={term}>{term}</span>) : <p>No missing terms in the sampled keyword set.</p>}</div></article>
            </div>}
            <p className="ats-report-disclaimer">Use these findings as an editing guide, not as a guarantee of passing an applicant tracking system. Different employers configure their systems differently. Never add a skill or achievement that is not true.</p>
          </section>}
        </section>
      </main>
    </div>
  );
}
