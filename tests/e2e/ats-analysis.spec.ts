import { expect, test } from "@playwright/test";
import { analyzeATS } from "../../lib/ats";

test.describe("ATS analysis edge cases", () => {
  test("matches short technical keywords including C#, C++, Go and .NET", () => {
    const result = analyzeATS(
      "Skills: C#, C++, Go, .NET, AWS and Docker",
      "Required: C#, C++, Go, .NET, AWS and Docker"
    );
    expect(result.matched).toEqual(expect.arrayContaining(["c#", "c++", "go", ".net", "aws", "docker"]));
    expect(result.keywordScore).toBe(100);
  });

  test("matches common inflected forms without changing displayed job terms", () => {
    const result = analyzeATS("Networking and managed servers", "Network, manage server");
    expect(result.matched).toEqual(expect.arrayContaining(["network", "manage", "server"]));
  });

  test("returns safe zero scores for empty inputs", () => {
    const result = analyzeATS("", "");
    expect(result.score).toBe(0);
    expect(result.wordCount).toBe(0);
    expect(result.matched).toEqual([]);
    expect(result.missing).toEqual([]);
    expect(result.suggestions.length).toBeGreaterThan(0);
  });

  test("does not award keyword points when the resume omits every job keyword", () => {
    const result = analyzeATS("Experienced professional with strong communication skills", "Kubernetes Terraform PostgreSQL");
    expect(result.keywordScore).toBe(0);
    expect(result.missing).toEqual(expect.arrayContaining(["kubernetes", "terraform", "postgresql"]));
  });

  test("recognizes section headings case-insensitively", () => {
    const result = analyzeATS(
      "PROFESSIONAL SUMMARY\nWORK EXPERIENCE\nEDUCATION\nTECHNICAL SKILLS",
      "network administration"
    );
    expect(result.sectionScore).toBe(100);
  });

  test("caps the final score at 100 and reports a finite score", () => {
    const result = analyzeATS(
      "Professional Summary Experience Education Skills 25% 10 clients 5 projects $500",
      "professional summary experience education skills"
    );
    expect(Number.isFinite(result.score)).toBe(true);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });
});
