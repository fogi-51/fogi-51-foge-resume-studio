import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { planIdForTier, razorpayConfig, type PaidTier } from "@/lib/subscription/razorpay";

export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  if (process.env.VERCEL_ENV === "preview") {
    return NextResponse.json({ error: "Paid checkout is disabled during beta testing." }, { status: 403 });
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  let tier: PaidTier;
  try {
    const body = await request.json();
    tier = body?.tier;
    if (tier !== "pro" && tier !== "premium") return NextResponse.json({ error: "Choose a valid paid plan." }, { status: 400 });

    const admin = createAdminClient();
    // Do not create a second paid billing agreement for an account that
    // already has a currently valid paid subscription. Free users may upgrade.
    const { data: active, error: activeError } = await admin
      .from("user_subscriptions")
      .select("tier,current_end")
      .eq("user_id", user.id)
      .eq("status", "active")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (activeError) throw activeError;
    const activeEnd = active?.current_end ? new Date(active.current_end).getTime() : null;
    const activeNow = !!active && (!activeEnd || activeEnd > Date.now());
    if (activeNow && (active.tier === "pro" || active.tier === "premium")) {
      return NextResponse.json({ error: "You already have an active paid plan. Manage your current subscription before starting another." }, { status: 409 });
    }

    const planId = planIdForTier(tier);
    const { keyId, keySecret } = razorpayConfig();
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
    const { error } = await admin.from("user_subscriptions").insert({
      user_id: user.id, tier, status: payload.status || "created", billing_period: "monthly",
      razorpay_plan_id: planId, razorpay_subscription_id: payload.id, updated_at: new Date().toISOString(),
    });
    if (error) {
      // Avoid leaving an orphaned Razorpay subscription if persistence fails.
      await fetch("https://api.razorpay.com/v1/subscriptions/" + encodeURIComponent(payload.id) + "/cancel", {
        method: "POST",
        headers: {
          Authorization: "Basic " + Buffer.from(keyId + ":" + keySecret).toString("base64"),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ cancel_at_cycle_end: false }),
        cache: "no-store",
      }).catch(() => undefined);
      return NextResponse.json({ error: "Subscription record could not be saved. The new subscription cancellation was requested; contact support if Razorpay shows it as active." }, { status: 503 });
    }
    return NextResponse.json({ subscriptionId: payload.id, keyId, tier }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Subscription checkout is unavailable.";
    const status = message.includes("not configured") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
