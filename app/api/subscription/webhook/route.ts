import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyWebhookSignature } from "@/lib/subscription/razorpay";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const statusMap: Record<string, string> = {
  "subscription.authenticated": "authenticated",
  "subscription.activated": "active",
  "subscription.charged": "active",
  "subscription.pending": "pending",
  "subscription.halted": "halted",
  "subscription.paused": "halted",
  "subscription.resumed": "active",
  "subscription.cancelled": "cancelled",
  "subscription.completed": "completed",
};
export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook is not configured." }, { status: 503 });
  const rawBody = Buffer.from(await request.arrayBuffer());
  const signature = request.headers.get("x-razorpay-signature") || "";
  if (!verifyWebhookSignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
  }
  let event: any;
  try { event = JSON.parse(rawBody.toString("utf8")); }
  catch { return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 }); }
  const eventId = request.headers.get("x-razorpay-event-id");
  const eventType = event?.event;
  const subscription = event?.payload?.subscription?.entity;
  if (!eventId || typeof eventType !== "string" || !subscription?.id) {
    return NextResponse.json({ error: "Required webhook fields are missing." }, { status: 400 });
  }
  const nextStatus = statusMap[eventType];
  if (!nextStatus) return NextResponse.json({ received: true, ignored: true });
  try {
    const admin = createAdminClient();
    const { data: seen } = await admin.from("razorpay_webhook_events").select("event_id").eq("event_id", eventId).maybeSingle();
    if (seen) return NextResponse.json({ received: true, duplicate: true });
    const update: Record<string, unknown> = {
      status: nextStatus, updated_at: new Date().toISOString(),
    };
    if (subscription.current_start) update.current_start = new Date(subscription.current_start * 1000).toISOString();
    if (subscription.current_end) update.current_end = new Date(subscription.current_end * 1000).toISOString();
    if (typeof subscription.cancel_at_cycle_end === "boolean") update.cancel_at_cycle_end = subscription.cancel_at_cycle_end;
    const { data: rows, error: updateError } = await admin.from("user_subscriptions").update(update)
      .eq("razorpay_subscription_id", subscription.id).select("id");
    if (updateError) throw updateError;
    if (!rows?.length) return NextResponse.json({ error: "Subscription record not found." }, { status: 404 });
    const { error: eventError } = await admin.from("razorpay_webhook_events").insert({ event_id: eventId, event_type: eventType });
    if (eventError && eventError.code !== "23505") throw eventError;
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "Webhook processing failed; Razorpay may retry this event." }, { status: 500 });
  }
}
