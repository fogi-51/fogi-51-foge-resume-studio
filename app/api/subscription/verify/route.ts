import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { razorpayConfig, verifySubscriptionCheckoutSignature } from "@/lib/subscription/razorpay";

export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  if (process.env.VERCEL_ENV === "preview") {
    return NextResponse.json({ error: "Paid checkout is disabled during beta testing." }, { status: 403 });
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  const body = await request.json().catch(() => null);
  const paymentId = body?.razorpay_payment_id;
  const subscriptionId = body?.razorpay_subscription_id;
  const signature = body?.razorpay_signature;
  if (![paymentId, subscriptionId, signature].every(value => typeof value === "string" && value.length > 0)) {
    return NextResponse.json({ error: "Invalid checkout response." }, { status: 400 });
  }
  try {
    const { keySecret } = razorpayConfig();
    const admin = createAdminClient();
    const { data: record, error } = await admin.from("user_subscriptions")
      .select("id,user_id,status").eq("user_id", user.id).eq("razorpay_subscription_id", subscriptionId).maybeSingle();
    if (error || !record) return NextResponse.json({ error: "Subscription not found." }, { status: 404 });
    if (!verifySubscriptionCheckoutSignature(paymentId, subscriptionId, signature, keySecret)) {
      return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });
    }
    const { error: updateError } = await admin.from("user_subscriptions").update({
      status: "authenticated", updated_at: new Date().toISOString(),
    }).eq("id", record.id).eq("user_id", user.id);
    if (updateError) return NextResponse.json({ error: "Could not confirm subscription." }, { status: 503 });
    return NextResponse.json({ verified: true, message: "Authorization verified. Final activation is confirmed by Razorpay webhook." });
  } catch {
    return NextResponse.json({ error: "Payment verification is temporarily unavailable." }, { status: 503 });
  }
}
