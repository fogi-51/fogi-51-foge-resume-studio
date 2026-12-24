import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { razorpayConfig } from "@/lib/subscription/razorpay";

export const dynamic = "force-dynamic";
export async function POST() {
  if (process.env.VERCEL_ENV === "preview") {
    return NextResponse.json({ error: "Subscription management is disabled during beta testing." }, { status: 403 });
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  try {
    const admin = createAdminClient();
    const { data: subscription, error } = await admin.from("user_subscriptions")
      .select("id,razorpay_subscription_id,cancel_at_cycle_end")
      .eq("user_id", user.id).eq("status", "active")
      .order("updated_at", { ascending: false }).limit(1).maybeSingle();
    if (error || !subscription?.razorpay_subscription_id) {
      return NextResponse.json({ error: "No active subscription was found." }, { status: 404 });
    }
    if (subscription.cancel_at_cycle_end) return NextResponse.json({ cancelled: true, cancelAtCycleEnd: true });
    const { keyId, keySecret } = razorpayConfig();
    const response = await fetch("https://api.razorpay.com/v1/subscriptions/" + encodeURIComponent(subscription.razorpay_subscription_id) + "/cancel", {
      method: "POST",
      headers: {
        Authorization: "Basic " + Buffer.from(keyId + ":" + keySecret).toString("base64"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ cancel_at_cycle_end: true }),
      cache: "no-store",
    });
    const payload = await response.json();
    if (!response.ok) return NextResponse.json({ error: "Razorpay could not schedule cancellation." }, { status: 502 });
    const { error: updateError } = await admin.from("user_subscriptions").update({
      cancel_at_cycle_end: true, updated_at: new Date().toISOString(),
    }).eq("id", subscription.id);
    if (updateError) return NextResponse.json({ error: "Cancellation was accepted but local status could not be updated." }, { status: 503 });
    return NextResponse.json({ cancelled: true, cancelAtCycleEnd: true, status: payload.status || "active" });
  } catch {
    return NextResponse.json({ error: "Cancellation is temporarily unavailable." }, { status: 503 });
  }
}
