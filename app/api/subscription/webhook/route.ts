import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyWebhookSignature } from "@/lib/subscription/razorpay";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RazorpaySubscriptionEntity = {
  id: string;
  current_start?: number | null;
  current_end?: number | null;
  cancel_at_cycle_end?: boolean;
};
type RazorpayWebhookEvent = {
  event?: string;
  payload?: {
    subscription?: {
      entity?: RazorpaySubscriptionEntity;
    };
  };
};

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

function isWebhookEvent(value: unknown): value is RazorpayWebhookEvent {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as RazorpayWebhookEvent;
  const subscription = candidate.payload?.subscription?.entity;
  return typeof candidate.event === "string" &&
    typeof subscription?.id === "string" &&
    subscription.id.length > 0;
}

export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook is not configured." }, { status: 503 });

  const rawBody = Buffer.from(await request.arrayBuffer());
  const signature = request.headers.get("x-razorpay-signature") || "";
  if (!verifyWebhookSignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody.toString("utf8")) as unknown;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }
  if (!isWebhookEvent(parsed)) {
    return NextResponse.json({ error: "Required webhook fields are missing." }, { status: 400 });
  }

  const eventId = request.headers.get("x-razorpay-event-id");
  if (!eventId) return NextResponse.json({ error: "Webhook event ID is missing." }, { status: 400 });

  const eventType = parsed.event as string;
  const subscription = parsed.payload?.subscription?.entity;
  if (!subscription) return NextResponse.json({ error: "Subscription entity is missing." }, { status: 400 });

  const nextStatus = statusMap[eventType];
  if (!nextStatus) return NextResponse.json({ received: true, ignored: true });

  try {
    const admin = createAdminClient();
    const { data: seen, error: seenError } = await admin
      .from("razorpay_webhook_events")
      .select("event_id")
      .eq("event_id", eventId)
      .maybeSingle();
    if (seenError) throw seenError;
    if (seen) return NextResponse.json({ received: true, duplicate: true });

    const update: Record<string, unknown> = {
      status: nextStatus,
      updated_at: new Date().toISOString(),
    };
    if (typeof subscription.current_start === "number") {
      update.current_start = new Date(subscription.current_start * 1000).toISOString();
    }
    if (typeof subscription.current_end === "number") {
      update.current_end = new Date(subscription.current_end * 1000).toISOString();
    }
    if (typeof subscription.cancel_at_cycle_end === "boolean") {
      update.cancel_at_cycle_end = subscription.cancel_at_cycle_end;
    }

    const { data: rows, error: updateError } = await admin
      .from("user_subscriptions")
      .update(update)
      .eq("razorpay_subscription_id", subscription.id)
      .select("id");
    if (updateError) throw updateError;
    if (!rows?.length) {
      return NextResponse.json({ error: "Subscription record not found." }, { status: 404 });
    }

    const { error: eventError } = await admin
      .from("razorpay_webhook_events")
      .insert({ event_id: eventId, event_type: eventType });
    if (eventError && eventError.code !== "23505") throw eventError;

    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json(
      { error: "Webhook processing failed; Razorpay may retry this event." },
      { status: 500 },
    );
  }
}
