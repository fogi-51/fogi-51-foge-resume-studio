import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { extractAIOutput } from "@/lib/ai-gateway";

export const runtime = "nodejs";
export const maxDuration = 45;

import { validateAIRequest, taskInstructions } from "@/lib/ai-request";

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
    const validation = validateAIRequest(body);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: validation.status });
    }
    const { task, source, jobDescription } = validation.value;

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
    let gatewayPayload: unknown;
    try {
      gatewayPayload = await upstream.json();
    } catch {
      return NextResponse.json({ error: "The AI gateway returned an invalid response. Try again later." }, { status: 502 });
    }
    const output = extractAIOutput(gatewayPayload);
    if (!output) return NextResponse.json({ error: "The AI gateway returned an empty response. Try again." }, { status: 502 });
    return NextResponse.json({ output, model });
  } catch (error) {
    const message = error instanceof Error && error.name === "TimeoutError" ? "The AI request timed out. Try a shorter input." : "Could not complete the AI request. Try again later.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
