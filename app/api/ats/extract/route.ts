import { NextResponse } from "next/server";
import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_FILE_SIZE = 4 * 1024 * 1024;
const MAX_TEXT_LENGTH = 60_000;

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Sign in before uploading a resume." }, { status: 401 });
  }

  const { data: withinLimit, error: rateLimitError } = await supabase.rpc("consume_api_rate_limit", {
    p_bucket: "ats_extract",
  });
  if (rateLimitError) {
    return NextResponse.json({ error: "Upload protection is temporarily unavailable. Please try again shortly." }, { status: 503 });
  }
  if (!withinLimit) {
    return NextResponse.json(
      { error: "Too many resume uploads. Please wait a few minutes before trying again." },
      { status: 429, headers: { "Retry-After": "600" } }
    );
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_FILE_SIZE + 128 * 1024) {
    return NextResponse.json({ error: "Resume files must be 4 MB or smaller." }, { status: 413 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "The upload could not be read. Choose a PDF or DOCX file and try again." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose a PDF or DOCX resume to upload." }, { status: 400 });
  }
  if (file.size === 0) {
    return NextResponse.json({ error: "The selected file is empty." }, { status: 400 });
  }
  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: "Resume files must be 4 MB or smaller." }, { status: 413 });
  }

  const extension = file.name.toLowerCase().split(".").pop();
  if (extension !== "pdf" && extension !== "docx") {
    return NextResponse.json({ error: "Unsupported file type. Upload a PDF or DOCX file." }, { status: 415 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  let extractedText = "";

  try {
    if (extension === "pdf") {
      if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
        return NextResponse.json({ error: "This file does not appear to be a valid PDF." }, { status: 400 });
      }
      const parser = new PDFParse({ data: buffer });
      try {
        const parsed = await parser.getText();
        extractedText = parsed.text;
      } finally {
        await parser.destroy();
      }
    } else {
      if (buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
        return NextResponse.json({ error: "This file does not appear to be a valid DOCX document." }, { status: 400 });
      }
      const parsed = await mammoth.extractRawText({ buffer });
      extractedText = parsed.value;
    }
  } catch {
    return NextResponse.json({ error: "We could not read this document. Try exporting it again as PDF or DOCX." }, { status: 422 });
  }

  const text = extractedText.replace(/\u0000/g, "").replace(/[ \t]+\n/g, "\n").trim();
  if (text.length < 40) {
    return NextResponse.json({
      error: "No readable resume text was found. If this is a scanned PDF, upload a text-based PDF or DOCX instead."
    }, { status: 422 });
  }

  return NextResponse.json({
    text: text.slice(0, MAX_TEXT_LENGTH),
    truncated: text.length > MAX_TEXT_LENGTH,
    fileName: file.name
  });
}
