export type ATSIssue = {
  category: string;
  title: string;
  severity: "high" | "medium" | "low";
  detail: string;
  recommendation: string;
};

export type ATSAnalysis = {
  score: number;
  keywordScore: number;
  sectionScore: number;
  lengthScore: number;
  impactScore: number;
  wordCount: number;
  matched: string[];
  missing: string[];
  suggestions: string[];
  issues: ATSIssue[];
  hasJobDescription: boolean;
};

const stopWords = new Set("about above after again against all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most my myself no nor not of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up very was we were what when where which while who whom why will with you your yours yourself yourselves role company job work team experience skills ability strong including required preferred responsible candidate position looking seeking must would may etc".split(" "));

const words = (value: string) => value.toLowerCase().match(/\.net|c\+\+|c#|\bgo\b|[a-z][a-z0-9+#.-]{2,}/g) || [];

function normalizeKeyword(value: string): string {
  let word = value.toLowerCase().replace(/[^a-z0-9+#]/g, "");
  if (word.length > 5 && word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (word.length > 6 && word.endsWith("ing")) {
    word = word.slice(0, -3);
    if (/(.)\1$/.test(word)) word = word.slice(0, -1);
    return word;
  }
  if (word.length > 5 && word.endsWith("ed")) {
    word = word.slice(0, -2);
    if (/(.)\1$/.test(word)) word = word.slice(0, -1);
    if (word.endsWith("ag")) word += "e";
    return word;
  }
  if (word.length > 4 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

const heading = (pattern: string) => new RegExp("(^|\\n)\\s*(?:" + pattern + ")\\s*(?=\\n|$)", "i");

export function analyzeATS(resume: string, job = ""): ATSAnalysis {
  const hasJobDescription = job.trim().length > 0;
  const emptyResume = !resume.trim();
  const frequency = new Map<string, number>();
  for (const token of words(job)) {
    if (!stopWords.has(token)) frequency.set(token, (frequency.get(token) || 0) + 1);
  }
  const keywords = [...frequency.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 25)
    .map(([word]) => word);
  const resumeWords = new Set(words(resume).map(normalizeKeyword));
  const matched = keywords.filter(word => resumeWords.has(normalizeKeyword(word)));
  const missing = keywords.filter(word => !resumeWords.has(normalizeKeyword(word)));

  const summaryHeading = heading("(?:professional\\s+)?(?:summary|profile|objective)");
  const experienceHeading = heading("(?:professional\\s+)?(?:work\\s+)?experience|employment\\s+history");
  const educationHeading = heading("(?:education|academic\\s+background|qualifications)");
  const skillsHeading = heading("(?:technical\\s+)?skills|core\\s+competencies|areas\\s+of\\s+expertise");
  const hasSkillsHeading = skillsHeading.test(resume);
  const skillTerms = [...resumeWords].filter(word => word.length > 2 && !stopWords.has(word));
  const keywordScore = hasJobDescription
    ? (keywords.length ? Math.round(matched.length / keywords.length * 100) : 0)
    : emptyResume ? 0 : Math.min(100, (hasSkillsHeading ? 45 : 20) + Math.min(55, skillTerms.length * 3));

  const sections = [summaryHeading, experienceHeading, educationHeading, skillsHeading];
  const sectionScore = emptyResume ? 0 : Math.round(sections.filter(rule => rule.test(resume)).length / sections.length * 100);
  const wordCount = words(resume).length;
  const lengthScore = wordCount >= 300 && wordCount <= 900 ? 100 : wordCount >= 180 && wordCount <= 1200 ? 70 : wordCount > 0 ? 40 : 0;
  const evidence = [
    /\\b\\d+(?:[.,]\\d+)?\\s?%/i,
    /\\$\\s?\\d+/i,
    /\\b\\d+\\s?(?:users|clients|projects|servers|tickets|hours|days|weeks|months|years)\\b/i
  ];
  const impactScore = Math.min(100, evidence.reduce((count, pattern) => count + Number(pattern.test(resume)), 0) * 34);
  const score = emptyResume ? 0 : hasJobDescription
    ? Math.round(keywordScore * 0.55 + sectionScore * 0.25 + lengthScore * 0.1 + impactScore * 0.1)
    : Math.round(keywordScore * 0.35 + sectionScore * 0.3 + lengthScore * 0.2 + impactScore * 0.15);

  const issues: ATSIssue[] = [];
  const addIssue = (issue: ATSIssue) => issues.push(issue);
  if (emptyResume) {
    addIssue({ category: "Resume content", title: "Resume content is missing", severity: "high", detail: "There is no resume text to evaluate yet.", recommendation: "Upload a text-based PDF or DOCX, select a saved resume, or paste your resume content before running the analysis." });
  } else {
    if (!/@[\\w.-]+\\.[a-z]{2,}/i.test(resume) && !/\\+?\\d[\\d\\s().-]{7,}\\d/.test(resume)) {
      addIssue({ category: "Contact details", title: "Contact information is missing", severity: "high", detail: "The resume does not clearly contain an email address or phone number.", recommendation: "Add a professional email address and a reachable phone number near your name." });
    }
    if (!summaryHeading.test(resume)) {
      addIssue({ category: "Structure", title: "Professional summary is missing", severity: "medium", detail: "Recruiters may not see a quick overview of your target role and strongest qualifications.", recommendation: "Add a 2–4 line summary tailored to the role. Keep it factual and specific." });
    }
    if (!experienceHeading.test(resume)) {
      addIssue({ category: "Structure", title: "Work experience section is missing", severity: "high", detail: "A standard experience heading was not detected.", recommendation: "Use a clear Work Experience or Professional Experience heading and list roles in reverse chronological order." });
    }
    if (!educationHeading.test(resume)) {
      addIssue({ category: "Structure", title: "Education section is missing", severity: "medium", detail: "Education or academic qualifications were not detected.", recommendation: "Add your qualification, institution and completion year where relevant." });
    }
    if (!hasSkillsHeading) {
      addIssue({ category: "Skills", title: "Skills section is missing", severity: "medium", detail: "A dedicated skills heading helps both recruiters and parsers identify capabilities.", recommendation: "Add a concise Skills or Technical Skills section using plain text terms that reflect your actual abilities." });
    }
    if (hasJobDescription && missing.length) {
      addIssue({ category: "Job match", title: "Important job-description terms are absent", severity: missing.length > 8 ? "high" : "medium", detail: missing.slice(0, 8).join(", ") + (missing.length > 8 ? " and other terms were not found." : " were not found in the resume text."), recommendation: "Include relevant missing terms only when they accurately describe your experience. Never add skills you do not have." });
    }
    if (impactScore < 50) {
      addIssue({ category: "Impact", title: "Achievements lack measurable evidence", severity: "medium", detail: "Few quantified outcomes were detected in the resume.", recommendation: "Where accurate, add scale and outcomes such as team size, ticket volume, uptime, time saved, projects delivered or percentage improvements." });
    }
    if (lengthScore < 70) {
      addIssue({ category: "Content length", title: wordCount < 180 ? "Resume may be too brief" : "Resume may be too long", severity: "low", detail: wordCount + " words were detected. This is a heuristic, not a strict hiring rule.", recommendation: "Prioritise relevant achievements and remove repetition. Do not add filler just to reach a word count." });
    }
    if (!issues.length) {
      addIssue({ category: "Final review", title: "No major structural issues detected", severity: "low", detail: "The automated checks found the main resume sections and supporting evidence.", recommendation: "Review dates, spelling, formatting and the accuracy of every claim before applying." });
    }
  }

  const suggestions = issues.map(issue => issue.recommendation);
  return { score, keywordScore, sectionScore, lengthScore, impactScore, wordCount, matched, missing, suggestions, issues, hasJobDescription };
}
