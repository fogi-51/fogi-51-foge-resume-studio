"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/client";

function LoginForm() {
  const params = useSearchParams();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const supabase = createClient();
      if (mode === "signin") {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) throw authError;
        const next = params.get("next");
        window.location.assign(next?.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
      } else {
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin + "/auth/callback" },
        });
        if (authError) throw authError;
        if (data.session) window.location.assign("/dashboard");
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
      <h1>{mode === "signin" ? "Welcome back." : "Build your next chapter."}</h1>
      <p className="auth-lede">{mode === "signin" ? "Sign in to continue working on your resumes and career plans." : "Create your account to save your work securely across devices."}</p>
      <div className="auth-tabs">
        <button type="button" className={mode === "signin" ? "active" : ""} onClick={() => { setMode("signin"); setError(""); setMessage(""); }}>Sign in</button>
        <button type="button" className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); setError(""); setMessage(""); }}>Create account</button>
      </div>
      <form onSubmit={submit} className="auth-form">
        <label>Email address<input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com"/></label>
        <label>Password<input type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={8} required value={password} onChange={event => setPassword(event.target.value)} placeholder="At least 8 characters"/></label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        {message && <p className="auth-success" role="status">{message}</p>}
        <button className="button button-primary auth-submit" disabled={busy}>{busy ? "Please wait…" : mode === "signin" ? "Sign in to workspace ↗" : "Create your account ↗"}</button>
      </form>
      <p className="auth-privacy">Your resumes are private to your account. Secure access is enforced by Supabase Row Level Security.</p>
    </section>
    <footer className="auth-footer">© {new Date().getFullYear()} FOGE IO · Resume Studio</footer>
  </main>;
}

export default function LoginPage() {
  return <Suspense fallback={<div className="loading-screen">Loading account…</div>}><LoginForm/></Suspense>;
}
