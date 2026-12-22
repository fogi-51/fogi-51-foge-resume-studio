import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const maxDuration = 60;

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] || character);
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");
  if (!secret || authorization !== "Bearer " + secret) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!url || !serviceKey) {
    return NextResponse.json({ error: "Reminder storage is not configured." }, { status: 503 });
  }
  const emailConfigured = Boolean(resendKey && from);

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const now = new Date().toISOString();
  const { data: reminders, error: remindersError } = await supabase.from("career_reminders")
    .select("id,user_id,title,body,remind_at")
    .is("completed_at", null)
    .lte("remind_at", now)
    .order("remind_at", { ascending: true })
    .limit(100);
  if (remindersError) return NextResponse.json({ error: "Could not load due reminders." }, { status: 500 });

  let sent = 0;
  let skipped = emailConfigured ? 0 : (reminders || []).length;
  let failed = 0;
  if (emailConfigured) for (const reminder of reminders || []) {
    const { data: preference } = await supabase.from("notification_preferences")
      .select("email_enabled,timezone").eq("user_id", reminder.user_id).maybeSingle();
    if (!preference?.email_enabled) { skipped += 1; continue; }

    const { data: previous } = await supabase.from("notification_deliveries")
      .select("id,status").eq("reminder_id", reminder.id).eq("channel", "email").maybeSingle();
    if (previous?.status === "sent" || previous?.status === "processing") { skipped += 1; continue; }

    const { data: account, error: accountError } = await supabase.auth.admin.getUserById(reminder.user_id);
    const email = account?.user?.email;
    if (accountError || !email) { failed += 1; continue; }

    let deliveryId = previous?.id;
    if (deliveryId) {
      const { error } = await supabase.from("notification_deliveries").update({
        status: "processing", last_error: null, updated_at: new Date().toISOString(),
      }).eq("id", deliveryId);
      if (error) { failed += 1; continue; }
    } else {
      const { data: created, error } = await supabase.from("notification_deliveries").insert({
        reminder_id: reminder.id, user_id: reminder.user_id, channel: "email", status: "processing",
      }).select("id").single();
      if (error) { failed += 1; continue; }
      deliveryId = created.id;
    }

    const title = String(reminder.title || "Career reminder");
    const body = String(reminder.body || "");
    const due = new Date(reminder.remind_at).toLocaleString("en", { dateStyle: "medium", timeStyle: "short", timeZone: preference.timezone || "UTC" }) + " (" + (preference.timezone || "UTC") + ")";
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: "Bearer " + resendKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          from,
          to: [email],
          subject: "FOGE Career Reminder: " + title,
          text: title + "\n\n" + body + "\n\nScheduled: " + due,
          html: "<main style=\"font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#182522\"><p style=\"letter-spacing:.15em;color:#147d78;font-size:12px\">FOGE RESUME STUDIO</p><h1>" + escapeHtml(title) + "</h1><p>" + escapeHtml(body).replace(/\n/g, "<br>") + "</p><p style=\"color:#71807b\">Scheduled: " + escapeHtml(due) + "</p></main>",
        }),
      });
      if (!response.ok) throw new Error("Email provider returned " + response.status);
      await supabase.from("notification_deliveries").update({
        status: "sent", sent_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      }).eq("id", deliveryId);
      sent += 1;
    } catch (error) {
      await supabase.from("notification_deliveries").update({
        status: "failed",
        last_error: error instanceof Error ? error.message.slice(0, 500) : "Delivery failed",
        updated_at: new Date().toISOString(),
      }).eq("id", deliveryId);
      failed += 1;
    }
  }

  let push: { processed?: number; sent?: number; skipped?: number; failed?: number; error?: string } = {};
  try {
    const response = await fetch(url + "/functions/v1/dispatch-push", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-cron-secret": secret },
      body: "{}",
    });
    push = await response.json().catch(() => ({ error: "Push dispatcher returned an unreadable response." }));
    if (!response.ok && !push.error) push.error = "Push dispatcher returned " + response.status;
  } catch {
    push = { error: "Push dispatcher could not be reached." };
  }

  return NextResponse.json({ processed: (reminders || []).length, email: { sent, skipped, failed }, push });
}
