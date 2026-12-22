import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { planIdForTier, razorpayConfig, type PaidTier } from "@/lib/subscription/razorpay";

export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  let tier: PaidTier;
  try {
    const body = await request.json();
    tier = body?.tier;
    if (tier !== "pro" && tier !== "premium") return NextResponse.json({ error: "Choose a valid paid plan." }, { status: 400 });
    const planId = planIdForTier(tier);
    const { keyId, keySecret } = razorpayConfig();
    const admin = createAdminClient();
    const response = await fetch("https://api.razorpay.com/v1/subscriptions", {
      method: "POST",
      headers: {
        Authorization: "Basic " + Buffer.from(keyId + ":" + keySecret).toString("base64"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ plan_id: planId, total_count: 120, quantity: 1, customer_notify: 1, notes: { supabase_user_id: user.id, tier } }),
      cache: "no-store",
    });
    const payload = await response.json();
    if (!response.ok || !payload.id) return NextResponse.json({ error: "Razorpay could not create the subscription." }, { status: 502 });
    const { error } = await admin.from("user_subscriptions").upsert({
      user_id: user.id, tier, status: payload.status || "created", billing_period: "monthly",
      razorpay_plan_id: planId, razorpay_subscription_id: payload.id, updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (error) return NextResponse.json({ error: "Subscription record could not be saved." }, { status: 503 });
    return NextResponse.json({ subscriptionId: payload.id, keyId, tier }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Subscription checkout is unavailable.";
    const status = message.includes("not configured") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
