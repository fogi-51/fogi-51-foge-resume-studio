export const taskInstructions = {
  summary: "Rewrite the professional summary for clarity, relevance and a confident professional tone. Keep it concise and ATS-readable.",
  experience: "Rewrite the work experience content into strong, concise achievement-focused bullets. Preserve every fact and do not invent metrics, tools, employers or responsibilities.",
  skills: "Organise the supplied skills into a clean, role-relevant skills section. Do not add skills that are not supported by the source content.",
  cover_letter: "Draft a tailored, professional cover letter using only facts in the resume and requirements in the job description. Do not invent experience, qualifications or achievements.",
} as const;

export type AIWritingTask = keyof typeof taskInstructions;

type ValidAIRequest = {
  task: AIWritingTask;
  source: string;
  jobDescription: string;
};

type ValidationResult =
  | { ok: true; value: ValidAIRequest }
  | { ok: false; status: 400 | 413; error: string };

/** Validate and normalize untrusted AI Writer request input before quota is consumed. */
export function validateAIRequest(body: unknown): ValidationResult {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, status: 400, error: "Request body must be a JSON object." };
  }

  const input = body as { task?: unknown; text?: unknown; jobDescription?: unknown };
  if (input.task !== undefined && typeof input.task !== "string") {
    return { ok: false, status: 400, error: "Writing task must be a string." };
  }
  if (input.text !== undefined && typeof input.text !== "string") {
    return { ok: false, status: 400, error: "Resume content must be plain text." };
  }
  if (input.jobDescription !== undefined && typeof input.jobDescription !== "string") {
    return { ok: false, status: 400, error: "Job description must be plain text." };
  }

  const task = input.task || "summary";
  if (!Object.prototype.hasOwnProperty.call(taskInstructions, task)) {
    return { ok: false, status: 400, error: "Unsupported writing task." };
  }

  const source = (input.text || "").trim();
  const jobDescription = (input.jobDescription || "").trim();
  if (source.length < 30 || source.length > 12000) {
    return { ok: false, status: 400, error: "Resume content must be between 30 and 12,000 characters." };
  }
  if (task === "cover_letter" && !jobDescription) {
    return { ok: false, status: 400, error: "Add the target job description for a tailored cover letter." };
  }
  if (jobDescription.length > 10000) {
    return { ok: false, status: 400, error: "Job description is too long. Keep it under 10,000 characters." };
  }

  return { ok: true, value: { task: task as AIWritingTask, source, jobDescription } };
}
