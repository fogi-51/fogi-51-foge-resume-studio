"use client";

import { useEffect, useState } from "react";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

const plans = [
  {
    id: "free",
    name: "Free",
    price: "₹0",
    period: "forever",
    description: "Start building a stronger resume at no cost.",
    templates: "6 resume templates",
    features: ["Resume builder and A4 preview", "Core career workspace", "Job and interview planning"],
    action: "Get started free",
  },
  {
    id: "pro",
    name: "Pro",
    price: "₹99",
    period: "/ month",
    description: "More choice for an active job search.",
    templates: "15 resume templates",
    features: ["Everything in Free", "9 additional professional templates", "ATS-friendly template options"],
    action: "Choose Pro",
  },
  {
    id: "premium",
    name: "Premium",
    price: "₹149",
    period: "/ month",
    description: "The complete template collection.",
    templates: "24 resume templates",
    features: ["Everything in Pro", "9 additional premium templates", "Access to the full template library"],
    action: "Choose Premium",
  },
] as const;

function loadRazorpay(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise(resolve => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay-checkout="true"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.dataset.razorpayCheckout = "true";
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function PricingSection() {
  const [busy, setBusy] = useState<"pro" | "premium" | null>(null);
  const [message, setMessage] = useState("");
  const [betaMode, setBetaMode] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/subscription/config", { cache: "no-store" })
      .then(async response => response.ok ? response.json() : null)
      .then(config => { if (active) setBetaMode(config ? config.betaMode === true : true); })
      .catch(() => { if (active) setBetaMode(true); });
    return () => { active = false; };
  }, []);

  const selectFree = async () => {
    setMessage("");
    try {
      const response = await fetch("/api/subscription/select", { method: "POST" });
      const result = await response.json();
      if (response.status === 401) {
        window.location.assign("/login?plan=free&next=%2Fdashboard");
        return;
      }
      if (!response.ok) throw new Error(result.error || "Free plan selection could not be saved.");
      window.location.assign("/dashboard");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Free plan selection failed. Please try again.");
    }
  };

  const subscribe = async (tier: "pro" | "premium") => {
    setBusy(tier);
    setMessage("");
    try {
      const response = await fetch("/api/subscription/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier }),
      });
      const result = await response.json();
      if (response.status === 401) {
        window.location.assign("/login?next=" + encodeURIComponent("/#pricing"));
        return;
      }
      if (!response.ok || !result.subscriptionId || !result.keyId) {
        throw new Error(result.error || "Checkout could not be started. Please try again.");
      }
      const loaded = await loadRazorpay();
      if (!loaded || !window.Razorpay) throw new Error("Razorpay Checkout could not load. Check your connection and retry.");

      const checkout = new window.Razorpay({
        key: result.keyId,
        subscription_id: result.subscriptionId,
        name: "FOGE IO",
        description: tier === "pro" ? "FOGE Resume Studio Pro · Monthly" : "FOGE Resume Studio Premium · Monthly",
        image: window.location.origin + "/favicon.ico",
        theme: { color: "#147d78" },
        modal: { ondismiss: () => setBusy(null) },
        handler: async (payment: { razorpay_payment_id: string; razorpay_subscription_id: string; razorpay_signature: string }) => {
          const verified = await fetch("/api/subscription/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payment),
          });
          const verification = await verified.json();
          if (!verified.ok) {
            setMessage(verification.error || "Payment authorization could not be verified.");
          } else {
            setMessage("Authorization verified. Your plan will unlock after Razorpay confirms activation. Refresh your workspace shortly.");
          }
          setBusy(null);
        },
      }) as { open: () => void; on: (event: string, callback: () => void) => void };
      checkout.on("payment.failed", () => {
        setMessage("Payment was not completed. No plan has been activated.");
        setBusy(null);
      });
      checkout.open();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Something went wrong. Please try again.");
      setBusy(null);
    }
  };

  return (
    <section className="pricing-section" id="pricing">
      <div className="wrap">
        <div className="pricing-heading">
          <div className="eyebrow">SIMPLE, TRANSPARENT PRICING</div>
          <h2>Choose the support<br />your next move needs.</h2>
          <p>{betaMode ? "Beta testing is open. All 24 templates are unlocked, payments are disabled, and testers should use sample content only." : "Start free. Upgrade only when you need more resume designs."}</p>
        </div>
        <div className="pricing-grid">
          {plans.map(plan => (
            <article className={"pricing-card" + (plan.id === "pro" ? " pricing-card-featured" : "")} key={plan.id}>
              {plan.id === "pro" && <span className="pricing-popular">MOST POPULAR</span>}
              <div className="pricing-plan-name">{plan.name}</div>
              <p className="pricing-description">{plan.description}</p>
              <div className="pricing-price"><strong>{plan.price}</strong><span>{plan.period}</span></div>
              <div className="pricing-template-count">{plan.templates}</div>
              <ul>{plan.features.map(feature => <li key={feature}><span aria-hidden="true">✓</span>{feature}</li>)}</ul>
              {plan.id === "free" ? (
                <button className="button pricing-button pricing-button-light" type="button" onClick={() => void selectFree()}>{plan.action} <span>↗</span></button>
              ) : (
                <button className="button pricing-button" type="button" onClick={() => subscribe(plan.id)} disabled={busy !== null || betaMode !== false}>
                  {busy === plan.id ? "Opening secure checkout…" : betaMode === true ? "Available after beta" : betaMode === null ? "Checking availability…" : plan.action}
                  {busy !== plan.id && !betaMode && <span>↗</span>}
                </button>
              )}
              <p className="pricing-footnote">{plan.id === "free" ? "No card required." : betaMode === true ? "Payments are disabled in this preview." : betaMode === null ? "Checking checkout availability…" : "Secure recurring payments. Cancel anytime."}</p>
            </article>
          ))}
        </div>
        {message && <p className="pricing-message" role="status">{message}</p>}
        <p className="pricing-note">All prices are in INR. Paid plans renew monthly and can be cancelled from your subscription settings.</p>
      </div>
    </section>
  );
}
