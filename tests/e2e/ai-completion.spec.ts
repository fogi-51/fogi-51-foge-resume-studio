import { expect, test } from "@playwright/test";
import { requestAICompletion } from "../../lib/ai-completion";

const input = {
  baseUrl: "https://gateway.example/v1/",
  apiKey: "test-only-secret",
  model: "auto",
  systemPrompt: "Preserve facts.",
  userPrompt: "Rewrite this resume.",
};

test.describe("AI gateway completion reliability", () => {
  test("sends an OpenAI-compatible request and returns generated text", async () => {
    let requestedUrl = "";
    let requestInit: RequestInit | undefined;
    const result = await requestAICompletion({
      ...input,
      fetcher: async (url, init) => {
        requestedUrl = String(url);
        requestInit = init;
        return new Response(JSON.stringify({ choices: [{ message: { content: "  Improved resume  " } }] }), { status: 200 });
      },
    });

    expect(result).toEqual({ ok: true, output: "Improved resume" });
    expect(requestedUrl).toBe("https://gateway.example/v1/chat/completions");
    expect(requestInit?.method).toBe("POST");
    expect(new Headers(requestInit?.headers).get("authorization")).toBe("Bearer test-only-secret");
    expect(JSON.parse(String(requestInit?.body))).toMatchObject({
      model: "auto",
      messages: [
        { role: "system", content: "Preserve facts." },
        { role: "user", content: "Rewrite this resume." },
      ],
    });
  });

  test("normalizes multipart text output", async () => {
    const result = await requestAICompletion({
      ...input,
      fetcher: async () => new Response(JSON.stringify({
        choices: [{ message: { content: [{ type: "text", text: "First bullet" }, { type: "image" }, { type: "text", text: "Second bullet" }] } }],
      })),
    });
    expect(result).toEqual({ ok: true, output: "First bullet\nSecond bullet" });
  });

  test("returns a safe error for rejected credentials", async () => {
    const result = await requestAICompletion({ ...input, fetcher: async () => new Response("denied", { status: 401 }) });
    expect(result).toMatchObject({ ok: false, status: 502, error: "The AI gateway rejected its server credential. Check the server-side AI configuration." });
    expect(JSON.stringify(result)).not.toContain(input.apiKey);
  });

  test("handles rate limits and upstream server failures without leaking response bodies", async () => {
    for (const status of [429, 500, 503]) {
      const result = await requestAICompletion({ ...input, fetcher: async () => new Response("private upstream diagnostic", { status }) });
      expect(result).toMatchObject({ ok: false, status: 502, error: "The AI gateway is temporarily unavailable. Try again later." });
      expect(JSON.stringify(result)).not.toContain("private upstream diagnostic");
    }
  });

  test("handles malformed JSON and empty gateway output", async () => {
    const malformed = await requestAICompletion({ ...input, fetcher: async () => new Response("not-json") });
    const empty = await requestAICompletion({ ...input, fetcher: async () => new Response(JSON.stringify({ choices: [] })) });
    expect(malformed).toMatchObject({ ok: false, status: 502, error: "The AI gateway returned an invalid response. Try again later." });
    expect(empty).toMatchObject({ ok: false, status: 502, error: "The AI gateway returned an empty response. Try again." });
  });

  test("converts timeout and network errors to stable user-facing responses", async () => {
    const timeout = await requestAICompletion({
      ...input,
      fetcher: async () => { throw Object.assign(new Error("timeout detail"), { name: "TimeoutError" }); },
    });
    const network = await requestAICompletion({
      ...input,
      fetcher: async () => { throw new Error("internal network detail"); },
    });
    expect(timeout).toMatchObject({ ok: false, status: 504, error: "The AI request timed out. Try a shorter input." });
    expect(network).toMatchObject({ ok: false, status: 502, error: "Could not reach the AI gateway. Try again later." });
    expect(JSON.stringify([timeout, network])).not.toContain("internal network detail");
  });
});
