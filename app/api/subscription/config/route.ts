import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const betaMode = process.env.VERCEL_ENV === "preview";
  return NextResponse.json({
    betaMode,
    paidCheckoutEnabled: !betaMode,
    aiWriterEnabled: Boolean(process.env.AI_API_KEY),
  }, { headers: { "Cache-Control": "no-store" } });
}
