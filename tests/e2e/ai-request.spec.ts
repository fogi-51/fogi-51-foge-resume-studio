import { expect, test } from "@playwright/test";
import { validateAIRequest } from "../../lib/ai-request";

const validResume = "Senior IT professional with experience in networking, Windows Server, security and automation.";

test.describe("AI Writer request validation", () => {
  test("defaults to summary and trims user input", () => {
    const result = validateAIRequest({ text: `  ${validResume}  ` });
    expect(result).toMatchObject({
      ok: true,
      value: { task: "summary", source: validResume, jobDescription: "" },
    });
  });

  test("rejects null, arrays and primitive payloads", () => {
    for (const value of [null, [], "text", 12, true]) {
      expect(validateAIRequest(value)).toMatchObject({ ok: false, status: 400 });
    }
  });

  test("rejects non-string fields and unsupported tasks", () => {
    expect(validateAIRequest({ text: 123 })).toMatchObject({ ok: false, error: "Resume content must be plain text." });
    expect(validateAIRequest({ task: 123, text: validResume })).toMatchObject({ ok: false, error: "Writing task must be a string." });
    expect(validateAIRequest({ task: "unknown", text: validResume })).toMatchObject({ ok: false, error: "Unsupported writing task." });
    expect(validateAIRequest({ jobDescription: [], text: validResume })).toMatchObject({ ok: false, error: "Job description must be plain text." });
  });

  test("enforces resume content boundaries", () => {
    expect(validateAIRequest({ text: "too short" })).toMatchObject({ ok: false, error: "Resume content must be between 30 and 12,000 characters." });
    expect(validateAIRequest({ text: "x".repeat(12001) })).toMatchObject({ ok: false, status: 400 });
    expect(validateAIRequest({ text: "x".repeat(30) })).toMatchObject({ ok: true });
    expect(validateAIRequest({ text: "x".repeat(12000) })).toMatchObject({ ok: true });
  });

  test("requires job description only for cover letters", () => {
    expect(validateAIRequest({ task: "cover_letter", text: validResume })).toMatchObject({ ok: false, error: "Add the target job description for a tailored cover letter." });
    expect(validateAIRequest({ task: "cover_letter", text: validResume, jobDescription: "  Build reliable services  " })).toMatchObject({
      ok: true,
      value: { task: "cover_letter", jobDescription: "Build reliable services" },
    });
  });

  test("rejects oversized job descriptions", () => {
    expect(validateAIRequest({ task: "cover_letter", text: validResume, jobDescription: "x".repeat(10001) })).toMatchObject({ ok: false, error: "Job description is too long. Keep it under 10,000 characters." });
    expect(validateAIRequest({ task: "cover_letter", text: validResume, jobDescription: "x".repeat(10000) })).toMatchObject({ ok: true });
  });
});
