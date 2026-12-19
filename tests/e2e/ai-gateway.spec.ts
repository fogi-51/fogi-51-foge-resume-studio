import { expect, test } from "@playwright/test";
import { extractAIOutput } from "../../lib/ai-gateway";

test.describe("AI gateway response parsing", () => {
  test("extracts standard string content", () => {
    expect(extractAIOutput({ choices: [{ message: { content: "  Generated text  " } }] })).toBe("Generated text");
  });

  test("joins multipart text and ignores empty or non-text parts", () => {
    expect(extractAIOutput({
      choices: [{ message: { content: [
        { type: "text", text: " First paragraph " },
        { type: "image", image_url: "ignored" },
        { type: "text", text: "" },
        { type: "text", text: " Second paragraph " }
      ] } }]
    })).toBe("First paragraph\nSecond paragraph");
  });

  test("returns empty output for missing choices", () => {
    expect(extractAIOutput({})).toBe("");
    expect(extractAIOutput({ choices: [] })).toBe("");
  });

  test("returns empty output for malformed choice and message shapes", () => {
    expect(extractAIOutput({ choices: [null] })).toBe("");
    expect(extractAIOutput({ choices: [{ message: null }] })).toBe("");
    expect(extractAIOutput({ choices: [{ message: { content: 42 } }] })).toBe("");
  });

  test("does not throw for null, primitive or array payloads", () => {
    expect(extractAIOutput(null)).toBe("");
    expect(extractAIOutput("unexpected")).toBe("");
    expect(extractAIOutput([])).toBe("");
  });
});
