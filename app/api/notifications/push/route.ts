import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type PushPayload = {
  endpoint?: string;
  keys?: { p256dh?: string; auth?: string };
};

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  let body: PushPayload;
  try { body = await request.json() as PushPayload; }
  catch { return NextResponse.json({ error: "Invalid subscription payload." }, { status: 400 }); }

  let endpoint: URL;
  try { endpoint = new URL(body.endpoint || ""); }
  catch { return NextResponse.json({ error: "Invalid push endpoint." }, { status: 400 }); }
  const allowedPushHosts = new Set(["fcm.googleapis.com", "updates.push.services.mozilla.com", "push.services.mozilla.com", "web.push.apple.com"]);
  if (endpoint.protocol !== "https:" || !allowedPushHosts.has(endpoint.hostname.toLowerCase()) ||
      !body.keys?.p256dh || !body.keys?.auth || body.keys.p256dh.length > 256 || body.keys.auth.length > 256) {
    return NextResponse.json({ error: "Invalid push subscription." }, { status: 400 });
  }

  const { error } = await supabase.from("push_subscriptions").upsert({
    user_id: user.id,
    endpoint: endpoint.toString(),
    p256dh: body.keys.p256dh,
    auth_secret: body.keys.auth,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,endpoint" });
  if (error) return NextResponse.json({ error: "Could not save this device subscription." }, { status: 500 });

  return NextResponse.json({ saved: true });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  let body: { endpoint?: string };
  try { body = await request.json() as { endpoint?: string }; }
  catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  if (!body.endpoint) return NextResponse.json({ error: "Push endpoint is required." }, { status: 400 });

  const { error } = await supabase.from("push_subscriptions").delete()
    .eq("user_id", user.id).eq("endpoint", body.endpoint);
  if (error) return NextResponse.json({ error: "Could not remove this device." }, { status: 500 });
  return NextResponse.json({ removed: true });
}
