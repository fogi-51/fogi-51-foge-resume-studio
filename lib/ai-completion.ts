import { extractAIOutput } from "@/lib/ai-gateway";

type CompletionInput = {
  baseUrl: string;
  apiKey: string;
  model: string;
  systemPrompt: string;
  userPrompt: string;
  fetcher?: typeof fetch;
};

export type CompletionResult =
  | { ok: true; output: string }
  | { ok: false; status: 502 | 504; error: string };

/** Call the OpenAI-compatible gateway and normalize all expected upstream failures. */
export async function requestAICompletion(input: CompletionInput): Promise<CompletionResult> {
  const fetcher = input.fetcher || fetch;
  try {
    const response = await fetcher(input.baseUrl.replace(/\\/+$/, "") + "/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + input.apiKey,
      },
      body: JSON.stringify({
        model: input.model,
        messages: [
          { role: "system", content: input.systemPrompt },
          { role: "user", content: input.userPrompt },
        ],
        temperature: 0.35,
        max_tokens: 1400,
      }),
      signal: AbortSignal.timeout(35000),
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        ok: false,
        status: 502,
        error: response.status === 401 || response.status === 403
          ? "The AI gateway rejected its server credential. Check the server-side AI configuration."
          : "The AI gateway is temporarily unavailable. Try again later.",
      };
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      return { ok: false, status: 502, error: "The AI gateway returned an invalid response. Try again later." };
    }

    const output = extractAIOutput(payload);
    if (!output) {
      return { ok: false, status: 502, error: "The AI gateway returned an empty response. Try again." };
    }
    return { ok: true, output };
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      return { ok: false, status: 504, error: "The AI request timed out. Try a shorter input." };
    }
    return { ok: false, status: 502, error: "Could not reach the AI gateway. Try again later." };
  }
}
