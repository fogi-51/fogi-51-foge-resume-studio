import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { templates, type SubscriptionTier, TIER_RANK } from "@/lib/templates";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  if (process.env.VERCEL_ENV === "preview") {
    return NextResponse.json({
      tier: "premium",
      hasPlan: true,
      status: "beta",
      allowedTemplateIds: templates.map(template => template.id),
      totalTemplates: templates.length,
      subscriptionId: null,
      cancelAtCycleEnd: false,
      betaAccess: true,
    }, { headers: { "Cache-Control": "private, no-store" } });
  }

  const { data, error } = await supabase.from("user_subscriptions")
    .select("tier,status,current_end,razorpay_subscription_id,cancel_at_cycle_end")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error && error.code !== "42P01") {
    return NextResponse.json({ error: "Unable to load subscription entitlement" }, { status: 503 });
  }

  const currentEnd = data?.current_end ? new Date(data.current_end).getTime() : null;
  const valid = !!data && (!currentEnd || currentEnd > Date.now());
  const tier: SubscriptionTier = valid && (data.tier === "pro" || data.tier === "premium") ? data.tier : "free";
  const allowed = templates.filter(template => TIER_RANK[tier] >= TIER_RANK[template.minTier]).map(template => template.id);
  return NextResponse.json({
    tier,
    hasPlan: valid,
    status: valid ? data.status : "inactive",
    allowedTemplateIds: allowed,
    totalTemplates: templates.length,
    subscriptionId: valid ? data.razorpay_subscription_id : null,
    cancelAtCycleEnd: valid ? !!data.cancel_at_cycle_end : false,
  }, { headers: { "Cache-Control": "private, no-store" } });
}
