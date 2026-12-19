import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const allowedTimezones = new Set([
  "UTC", "Asia/Kolkata", "Asia/Dhaka", "Asia/Singapore", "Europe/London",
  "Europe/Berlin", "America/New_York", "America/Chicago", "America/Denver",
  "America/Los_Angeles", "Australia/Sydney",
]);

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const { data, error } = await supabase.from("notification_preferences")
    .select("email_enabled,push_enabled,timezone")
    .eq("user_id", user.id).maybeSingle();
  if (error) return NextResponse.json({ error: "Could not load notification preferences." }, { status: 500 });
  return NextResponse.json({ preferences: data || { email_enabled: false, push_enabled: false, timezone: "UTC" } });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid preferences." }, { status: 400 });
  const value = body as Record<string, unknown>;
  if (typeof value.email_enabled !== "boolean" || typeof value.push_enabled !== "boolean" ||
      typeof value.timezone !== "string" || !allowedTimezones.has(value.timezone)) {
    return NextResponse.json({ error: "Choose valid notification settings." }, { status: 400 });
  }

  const { data, error } = await supabase.from("notification_preferences").upsert({
    user_id: user.id,
    email_enabled: value.email_enabled,
    push_enabled: value.push_enabled,
    timezone: value.timezone,
    updated_at: new Date().toISOString(),
  }).select("email_enabled,push_enabled,timezone").single();
  if (error) return NextResponse.json({ error: "Could not save notification preferences." }, { status: 500 });
  return NextResponse.json({ preferences: data });
}
