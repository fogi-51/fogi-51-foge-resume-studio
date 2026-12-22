"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { templates, type SubscriptionTier, TIER_RANK } from "@/lib/templates";

declare global {
  interface Window { Razorpay?: new (options: Record<string, unknown>) => { open: () => void }; }
}
type Entitlement = { tier: SubscriptionTier; allowedTemplateIds: string[]; subscriptionId?: string | null; cancelAtCycleEnd?: boolean };
export default function TemplatesPage() {
  const [filter, setFilter] = useState("All");
  const [entitlement, setEntitlement] = useState<Entitlement>({ tier: "free", allowedTemplateIds: templates.filter(t => t.minTier === "free").map(t => t.id) });
  const [busyTier, setBusyTier] = useState<SubscriptionTier | null>(null);
  const [notice, setNotice] = useState("");
  const categories = ["All", "Professional", "Executive", "Technical", "Modern", "Minimal", "Creative", "International", "Academic"];
  const visible = filter === "All" ? templates : templates.filter(t => t.category === filter);

  useEffect(() => {
    let active = true;
    fetch("/api/subscription/entitlement", { cache: "no-store" })
      .then(async response => response.ok ? response.json() : null)
      .then(data => { if (active && data?.tier) setEntitlement(data); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  async function cancelSubscription() {\n    setNotice("");\n    try {\n      const response = await fetch("/api/subscription/cancel", { method: "POST" });\n      const data = await response.json();\n      if (!response.ok) throw new Error(data.error || "Cancellation could not be scheduled.");\n      setNotice("Your subscription is set to cancel at the end of the current billing cycle.");\n      const refreshed = await fetch("/api/subscription/entitlement", { cache: "no-store" });\n      if (refreshed.ok) setEntitlement(await refreshed.json());\n    } catch (error) { setNotice(error instanceof Error ? error.message : "Cancellation failed."); }\n  }\n\n  async function upgrade(tier: "pro" | "premium") {
    setBusyTier(tier); setNotice("");
    try {
      const response = await fetch("/api/subscription/checkout", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tier }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Checkout could not be started.");
      if (!window.Razorpay) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("Razorpay Checkout could not load."));
          document.body.appendChild(script);
        });
      }
      if (!window.Razorpay) throw new Error("Razorpay Checkout is unavailable.");
      const checkout = new window.Razorpay({
        key: data.keyId,
        subscription_id: data.subscriptionId,
        name: "FOGE Resume Studio",
        description: tier === "pro" ? "Pro · Monthly subscription" : "Premium · Monthly subscription",
        theme: { color: "#147d78" },
        handler: async (result: Record<string, string>) => {
          const verified = await fetch("/api/subscription/verify", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify(result),
          });
          const confirmation = await verified.json();
          if (!verified.ok) { setNotice(confirmation.error || "Payment verification failed."); return; }
          setNotice("Authorization verified. Your plan will unlock after Razorpay confirms activation.");
          const refreshed = await fetch("/api/subscription/entitlement", { cache: "no-store" });
          if (refreshed.ok) setEntitlement(await refreshed.json());
        },
      });
      checkout.open();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Checkout could not be started.");
    } finally { setBusyTier(null); }
  }

  return <div className="app-shell"><aside className="sidebar"><Link href="/" className="brand side-brand"><span className="brand-mark">F</span><span>FOGE<span className="brand-light"> STUDIO</span></span></Link><div className="side-label">WORKSPACE</div><Link className="side-link" href="/dashboard"><span>▦</span> Overview</Link><Link className="side-link active" href="/templates"><span>▤</span> Resume templates</Link><Link className="side-link" href="/builder"><span>✎</span> Resume builder</Link><div className="sidebar-bottom"><div className="help-card"><b>Not sure where to start?</b><p>ATS-friendly layouts are a strong default for most applications.</p><Link href="/dashboard">Back to overview ↗</Link></div></div></aside><main className="dashboard-main"><header className="dash-top"><div className="breadcrumb"><Link href="/dashboard">Workspace</Link> <span>/</span> Resume templates</div><div className="top-right"><span className="subscription-pill">{entitlement.tier.toUpperCase()} PLAN</span><span className="user-avatar">F</span></div></header><section className="dash-content"><div className="eyebrow">THE TEMPLATE LIBRARY</div><div className="template-page-title"><div><h1>Find your format.</h1><p>Thoughtful layouts to make your experience easy to see and remember.</p></div><Link href="/dashboard" className="text-link">← Back to workspace</Link></div>
    <div className="plan-banner"><div><b>{entitlement.tier === "free" ? "Start free. Upgrade when you need more." : entitlement.tier === "pro" ? "Your Pro library is unlocked." : "Your complete template library is unlocked."}</b><p>Free: 6 templates · Pro: 15 templates · Premium: all 24 templates</p></div><div className="plan-actions">{entitlement.tier !== "pro" && entitlement.tier !== "premium" && <button className="button button-outline" disabled={!!busyTier} onClick={() => void upgrade("pro")}>{busyTier === "pro" ? "Opening…" : "Get Pro"}</button>}{entitlement.tier !== "premium" && <button className="button button-primary" disabled={!!busyTier} onClick={() => void upgrade("premium")}>{busyTier === "premium" ? "Opening…" : "Get Premium"}</button>}{entitlement.subscriptionId && <button className="button button-outline" disabled={!!entitlement.cancelAtCycleEnd} onClick={() => void cancelSubscription()}>{entitlement.cancelAtCycleEnd ? "Cancellation scheduled" : "Cancel plan"}</button>}</div></div>
    {notice && <p className="subscription-notice" role="status">{notice}</p>}
    <div className="filter-row">{categories.map(c=><button key={c} className={filter===c?"filter-chip selected":"filter-chip"} onClick={()=>setFilter(c)}>{c}</button>)}</div><div className="gallery-grid">{visible.map(t=>{const unlocked=TIER_RANK[entitlement.tier]>=TIER_RANK[t.minTier];return <article className={"gallery-card "+(!unlocked?"gallery-card-locked":"")} key={t.id}><div className={"gallery-art gallery-"+t.id} style={{"--accent":t.accent} as CSSProperties}><div className="gallery-paper"><div className="gallery-name">ALEX MORGAN</div><div className="gallery-role">PRODUCT DESIGNER</div><div className="gallery-rule"/><b>PROFILE</b><i/><i/><i className="short"/><b>EXPERIENCE</b><i/><i/><i className="short"/><b>EDUCATION</b><i/><i className="short"/></div>{t.featured&&<span className="featured-tag">FEATURED</span>}{!unlocked&&<span className="locked-tag">🔒 {t.minTier.toUpperCase()}</span>}</div><div className="gallery-meta"><div><h2>{t.name}</h2><span>{t.category} · {t.description}</span></div>{unlocked?<Link href={"/builder?template="+t.id} className="icon-link" aria-label={"Use "+t.name+" template"}>↗</Link>:<button className="unlock-button" onClick={()=>void upgrade(t.minTier as "pro"|"premium")} disabled={!!busyTier}>Upgrade ↗</button>}</div></article>;})}</div></section></main></div>;
}
