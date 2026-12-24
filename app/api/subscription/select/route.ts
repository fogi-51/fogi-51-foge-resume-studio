import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Sign in before selecting a plan." }, { status: 401 });
  }

  if (process.env.VERCEL_ENV === "preview") {
    return NextResponse.json({ selected: true, tier: "premium", betaAccess: true }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  try {
    const admin = createAdminClient();
    const { data: active, error: lookupError } = await admin
      .from("user_subscriptions")
      .select("tier,current_end")
      .eq("user_id", user.id)
      .eq("status", "active")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (lookupError) throw lookupError;
    const endTime = active?.current_end ? new Date(active.current_end).getTime() : null;
    const activeNow = !!active && (!endTime || endTime > Date.now());

    if (activeNow && (active.tier === "pro" || active.tier === "premium")) {
      return NextResponse.json({ error: "You already have an active paid plan." }, { status: 409 });
    }
    if (activeNow && active.tier === "free") {
      return NextResponse.json({ selected: true, tier: "free" });
    }

    const { error: insertError } = await admin.from("user_subscriptions").insert({
      user_id: user.id,
      tier: "free",
      status: "active",
      billing_period: "monthly",
      updated_at: new Date().toISOString(),
    });
    if (insertError) throw insertError;

    return NextResponse.json({ selected: true, tier: "free" }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return NextResponse.json({ error: "Your Free plan could not be saved. Please retry." }, { status: 503 });
  }
}
