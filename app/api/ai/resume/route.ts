import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 45;

const taskInstructions: Record<string,string> = {
  summary: "Rewrite the professional summary for clarity, relevance and a confident professional tone. Keep it concise and ATS-readable.",
  experience: "Rewrite the work experience content into strong, concise achievement-focused bullets. Preserve every fact and do not invent metrics, tools, employers or responsibilities.",
  skills: "Organise the supplied skills into a clean, role-relevant skills section. Do not add skills that are not supported by the source content.",
  cover_letter: "Draft a tailored, professional cover letter using only facts in the resume and requirements in the job description. Do not invent experience, qualifications or achievements.",
};

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Sign in to use FOGE AI Writer." }, { status: 401 });

    const apiKey = process.env.AI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "FOGE AI Gateway is not fully connected yet. Add the server-side AI_API_KEY in Vercel to enable generation." }, { status: 503 });

    const contentLength = Number(request.headers.get("content-length") || "0");
    if (contentLength > 24000) return NextResponse.json({ error: "Request is too large. Keep the resume and job description within the stated limits." }, { status: 413 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Request body must be a JSON object." }, { status: 400 });
    }
    const input = body as { task?: unknown; text?: unknown; jobDescription?: unknown };
    if (input.task !== undefined && typeof input.task !== "string") return NextResponse.json({ error: "Writing task must be a string." }, { status: 400 });
    if (input.text !== undefined && typeof input.text !== "string") return NextResponse.json({ error: "Resume content must be plain text." }, { status: 400 });
    if (input.jobDescription !== undefined && typeof input.jobDescription !== "string") return NextResponse.json({ error: "Job description must be plain text." }, { status: 400 });
    const task = input.task || "summary";
    const source = (input.text || "").trim();
    const jobDescription = (input.jobDescription || "").trim();
    if (!taskInstructions[task]) return NextResponse.json({ error: "Unsupported writing task." }, { status: 400 });
    if (source.length < 30 || source.length > 12000) return NextResponse.json({ error: "Resume content must be between 30 and 12,000 characters." }, { status: 400 });
    if (task === "cover_letter" && !jobDescription) return NextResponse.json({ error: "Add the target job description for a tailored cover letter." }, { status: 400 });
    if (jobDescription.length > 10000) return NextResponse.json({ error: "Job description is too long. Keep it under 10,000 characters." }, { status: 400 });

    const { data: quotaAvailable, error: quotaError } = await supabase.rpc("consume_ai_request", { max_per_day: 20 });
    if (quotaError) return NextResponse.json({ error: "Could not verify AI usage limits. Try again later." }, { status: 503 });
    if (!quotaAvailable) return NextResponse.json({ error: "Your daily FOGE AI writing limit has been reached. Try again tomorrow." }, { status: 429 });

    const baseUrl = (process.env.AI_BASE_URL || "https://tech.ovowpp.online/v1").replace(/\/+$/, "");
    const model = process.env.AI_MODEL || "auto";
    const userPrompt = [
      "SOURCE RESUME CONTENT:",
      source,
      jobDescription ? "\nTARGET JOB DESCRIPTION:\n" + jobDescription : "",
      "\nReturn only the rewritten content. Preserve truth. If a useful detail is missing, do not guess.",
    ].join("\n");

    const upstream = await fetch(baseUrl + "/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiKey },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: "You are FOGE Resume Writer, a careful professional career-writing assistant. " + taskInstructions[task] + " Never fabricate facts, dates, certifications, numbers, employers or skills. Preserve the candidate's actual experience. Use plain text with readable bullets." },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.35,
        max_tokens: 1400,
      }),
      signal: AbortSignal.timeout(35000),
      cache: "no-store",
    });

    if (!upstream.ok) {
      return NextResponse.json({ error: upstream.status === 401 || upstream.status === 403 ? "The AI gateway rejected its server credential. Check the server-side AI_API_KEY configuration." : "The AI gateway is temporarily unavailable. Try again later." }, { status: 502 });
    }
    const result = await upstream.json() as { choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }> };
    const content = result.choices?.[0]?.message?.content;
    const output = typeof content === "string" ? content : Array.isArray(content) ? content.map(part => part.text || "").join("\n") : "";
    if (!output.trim()) return NextResponse.json({ error: "The AI gateway returned an empty response. Try again." }, { status: 502 });
    return NextResponse.json({ output: output.trim(), model });
  } catch (error) {
    const message = error instanceof Error && error.name === "TimeoutError" ? "The AI request timed out. Try a shorter input." : "Could not complete the AI request. Try again later.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
