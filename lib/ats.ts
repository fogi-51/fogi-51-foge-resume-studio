export type ATSAnalysis = {
  score: number; keywordScore: number; sectionScore: number; lengthScore: number; impactScore: number;
  wordCount: number; matched: string[]; missing: string[]; suggestions: string[];
};

const stopWords = new Set("about above after again against all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most my myself no nor not of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up very was we were what when where which while who whom why will with you your yours yourself yourselves role company job work team experience skills ability strong including required preferred responsible candidate position looking seeking must would may etc".split(" "));
// Preserve common short technical keywords (C#, C++, Go and .NET).
const words = (value: string) => value.toLowerCase().match(/\.net|c\+\+|c#|\bgo\b|[a-z][a-z0-9+#.-]{2,}/g) || [];

/**
 * Normalize common English inflections so related forms such as
 * "network" and "networking" can match without changing displayed terms.
 */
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
    if (/(.)\\1$/.test(word)) word = word.slice(0, -1);
    // Restore the silent "e" in common verbs such as manage/managed.
    if (word.endsWith("ag")) word += "e";
    return word;
  }
  if (word.length > 4 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

export function analyzeATS(resume: string, job: string): ATSAnalysis {
  const frequency = new Map<string, number>();
  for (const token of words(job)) if (!stopWords.has(token)) frequency.set(token, (frequency.get(token) || 0) + 1);
  const keywords = [...frequency.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 25).map(([word]) => word);
  const resumeWords = new Set(words(resume).map(normalizeKeyword));
  const matched = keywords.filter(word => resumeWords.has(normalizeKeyword(word)));
  const missing = keywords.filter(word => !resumeWords.has(normalizeKeyword(word)));
  const keywordScore = keywords.length ? Math.round(matched.length / keywords.length * 100) : 0;
  const sections = [/professional summary|summary|profile|objective/i, /professional experience|work experience|employment|experience/i, /education|academic/i, /skills|technical skills/i];
  const sectionScore = Math.round(sections.filter(rule => rule.test(resume)).length / 4 * 100);
  const wordCount = words(resume).length;
  const lengthScore = wordCount >= 300 && wordCount <= 900 ? 100 : wordCount >= 180 && wordCount <= 1200 ? 70 : wordCount > 0 ? 40 : 0;
  const evidence = [/\b\d+(?:[.,]\d+)?\s?%/i, /\$\s?\d+/i, /\b\d+\s?(?:users|clients|projects|servers|tickets|hours|days|weeks|months|years)\b/i];
  const impactScore = Math.min(100, evidence.reduce((count, pattern) => count + Number(pattern.test(resume)), 0) * 34);
  const score = Math.round(keywordScore * 0.55 + sectionScore * 0.25 + lengthScore * 0.1 + impactScore * 0.1);
  const suggestions: string[] = [];
  if (missing.length) suggestions.push("Add relevant terms only where they truthfully match your experience. Prioritise: " + missing.slice(0, 6).join(", ") + ".");
  if (sectionScore < 100) suggestions.push("Use clear, standard headings for summary, experience, education and skills.");
  if (lengthScore < 70) suggestions.push("Add enough relevant detail to explain your recent experience without padding the document.");
  if (impactScore < 50) suggestions.push("Strengthen experience bullets with measurable outcomes, scale or service improvements where accurate.");
  if (!suggestions.length) suggestions.push("Your draft covers the main checks. Tailor the wording to the role and proofread before sending.");
  return { score, keywordScore, sectionScore, lengthScore, impactScore, wordCount, matched, missing, suggestions };
}
