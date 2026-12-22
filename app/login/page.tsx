"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/client";

function LoginForm() {
  const params = useSearchParams();
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(params.get("message") === "signed_out" ? "You have been signed out successfully." : "");
  const [error, setError] = useState(params.get("error") === "auth_callback_failed" ? "That sign-in or password-reset link could not be verified. Request a fresh email link and try again." : params.get("error") === "signout_failed" ? "Your local session was cleared, but the server could not confirm sign-out. Please sign in again if needed." : "");

  useEffect(() => {
    if (params.get("plan") !== "free") return;
    let active = true;
    void (async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!active || !user) return;
      const response = await fetch("/api/subscription/select", { method: "POST" });
      const result = await response.json();
      if (!response.ok) {
        if (active) setError(result.error || "Your Free plan could not be selected.");
        return;
      }
      if (active) {
        const requestedNext = params.get("next");
        const destination = requestedNext ? new URL(requestedNext, window.location.origin) : new URL("/dashboard", window.location.origin);
        window.location.assign(destination.origin === window.location.origin ? destination.href : "/dashboard");
      }
    })().catch(() => {
      if (active) setError("Your Free plan could not be selected. Please sign in again.");
    });
    return () => { active = false; };
  }, [params]);

  const finishAuthentication = async () => {
    if (params.get("plan") === "free") {
      const selection = await fetch("/api/subscription/select", { method: "POST" });
      const result = await selection.json();
      if (!selection.ok) throw new Error(result.error || "Your Free plan could not be selected.");
    }
    const requestedNext = params.get("next");
    const destination = requestedNext ? new URL(requestedNext, window.location.origin) : new URL("/dashboard", window.location.origin);
    window.location.assign(destination.origin === window.location.origin ? destination.href : "/dashboard");
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const supabase = createClient();
      if (mode === "reset") {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + "/auth/callback?next=/reset-password" });
        if (authError) throw authError;
        setMessage("If an account exists for this email, a password reset link has been sent.");
      } else if (mode === "signin") {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) throw authError;
        await finishAuthentication();
      } else {
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin + "/auth/callback?next=" + encodeURIComponent(
              params.get("plan") === "free"
                ? "/login?plan=free&next=" + encodeURIComponent(params.get("next") || "/dashboard")
                : params.get("next") || "/dashboard"
            ),
          },
        });
        if (authError) throw authError;
        if (data.session) await finishAuthentication();
        else setMessage("Check your inbox for the confirmation link. Then return here to sign in.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return <main className="auth-page">
    <Link href="/" className="brand auth-brand"><span className="brand-mark">F</span><span>FOGE<span className="brand-light"> STUDIO</span></span></Link>
    <section className="auth-card">
      <div className="eyebrow">YOUR CAREER WORKSPACE</div>
      <h1>{mode === "signin" ? "Welcome back." : mode === "reset" ? "Reset your password." : "Build your next chapter."}</h1>
      <p className="auth-lede">{mode === "signin" ? "Sign in to continue working on your resumes and career plans." : mode === "reset" ? "Enter your account email and we will send a secure reset link." : "Create your account to save your work securely across devices."}</p>
      {mode !== "reset" ? <div className="auth-tabs">
        <button type="button" className={mode === "signin" ? "active" : ""} onClick={() => { setMode("signin"); setError(""); setMessage(""); }}>Sign in</button>
        <button type="button" className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); setError(""); setMessage(""); }}>Create account</button>
      </div> : <button type="button" className="auth-back-link" onClick={() => { setMode("signin"); setError(""); setMessage(""); }}>← Back to sign in</button>}
      <form onSubmit={submit} className="auth-form">
        <label>Email address<input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com"/></label>
        {mode !== "reset" && <label>Password<input type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={8} required value={password} onChange={event => setPassword(event.target.value)} placeholder="At least 8 characters"/></label>}
        {mode === "signin" && <button type="button" className="auth-forgot" onClick={() => { setMode("reset"); setError(""); setMessage(""); }}>Forgot password?</button>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        {message && <p className="auth-success" role="status">{message}</p>}
        <button className="button button-primary auth-submit" disabled={busy}>{busy ? "Please wait…" : mode === "signin" ? "Sign in to workspace ↗" : mode === "reset" ? "Send reset link ↗" : "Create your account ↗"}</button>
      </form>
      <p className="auth-privacy">Your resumes are private to your account. Secure access is enforced by Supabase Row Level Security.</p>
    </section>
    <footer className="auth-footer">© {new Date().getFullYear()} FOGE IO · Resume Studio</footer>
  </main>;
}

export default function LoginPage() {
  return <Suspense fallback={<main className="loading-screen"><h1>Loading account</h1><p role="status" aria-live="polite">Preparing your sign-in options…</p></main>}><LoginForm/></Suspense>;
}
