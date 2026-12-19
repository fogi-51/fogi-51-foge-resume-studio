import { createClient } from "npm:@supabase/supabase-js@2.120.1";
import webpush from "npm:web-push@3.6.7";

Deno.serve(async (request: Request) => {
  const cronSecret = Deno.env.get("CRON_SECRET");
  if (!cronSecret || request.headers.get("x-cron-secret") !== cronSecret) {
    return new Response(JSON.stringify({ error: "Unauthorized." }), {
      status: 401, headers: { "Content-Type": "application/json" },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const publicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  const privateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  const subject = Deno.env.get("VAPID_SUBJECT");
  if (!supabaseUrl || !serviceRoleKey || !publicKey || !privateKey || !subject) {
    return new Response(JSON.stringify({ error: "Push delivery is not configured." }), {
      status: 503, headers: { "Content-Type": "application/json" },
    });
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const now = new Date().toISOString();
  const { data: reminders, error } = await supabase.from("career_reminders")
    .select("id,user_id,title,body,remind_at")
    .is("completed_at", null).lte("remind_at", now)
    .order("remind_at", { ascending: true }).limit(100);
  if (error) return new Response(JSON.stringify({ error: "Could not load due reminders." }), { status: 500 });

  let sent = 0, skipped = 0, failed = 0;
  for (const reminder of reminders || []) {
    const { data: prefs } = await supabase.from("notification_preferences")
      .select("push_enabled").eq("user_id", reminder.user_id).maybeSingle();
    if (!prefs?.push_enabled) { skipped++; continue; }

    const { data: previous } = await supabase.from("notification_deliveries")
      .select("id,status").eq("reminder_id", reminder.id).eq("channel", "push").maybeSingle();
    if (previous?.status === "sent" || previous?.status === "processing") { skipped++; continue; }

    const { data: devices, error: devicesError } = await supabase.from("push_subscriptions")
      .select("id,endpoint,p256dh,auth_secret").eq("user_id", reminder.user_id);
    if (devicesError || !devices?.length) { skipped++; continue; }

    let deliveryId = previous?.id;
    if (deliveryId) {
      const { error: updateError } = await supabase.from("notification_deliveries")
        .update({ status: "processing", last_error: null, updated_at: new Date().toISOString() }).eq("id", deliveryId);
      if (updateError) { failed++; continue; }
    } else {
      const { data: created, error: createError } = await supabase.from("notification_deliveries")
        .insert({ reminder_id: reminder.id, user_id: reminder.user_id, channel: "push", status: "processing" })
        .select("id").single();
      if (createError) { failed++; continue; }
      deliveryId = created.id;
    }

    let delivered = false;
    const payload = JSON.stringify({
      title: String(reminder.title || "FOGE Career Reminder"),
      body: String(reminder.body || "You have a career reminder."),
      url: "/career",
      tag: "career-reminder-" + reminder.id,
    });
    for (const device of devices) {
      try {
        await webpush.sendNotification({
          endpoint: device.endpoint,
          keys: { p256dh: device.p256dh, auth: device.auth_secret },
        }, payload, { TTL: 60 * 60 * 24 });
        delivered = true;
      } catch (sendError) {
        const statusCode = (sendError as { statusCode?: number }).statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await supabase.from("push_subscriptions").delete().eq("id", device.id);
        }
      }
    }

    if (delivered) {
      await supabase.from("notification_deliveries").update({
        status: "sent", sent_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      }).eq("id", deliveryId);
      sent++;
    } else {
      await supabase.from("notification_deliveries").update({
        status: "failed", last_error: "No registered device accepted the push notification.",
        updated_at: new Date().toISOString(),
      }).eq("id", deliveryId);
      failed++;
    }
  }

  return new Response(JSON.stringify({ processed: (reminders || []).length, sent, skipped, failed }), {
    headers: { "Content-Type": "application/json" },
  });
});
