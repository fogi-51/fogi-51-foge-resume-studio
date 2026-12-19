"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage(){
  const router=useRouter();
  const [password,setPassword]=useState("");
  const [confirm,setConfirm]=useState("");
  const [busy,setBusy]=useState(false);
  const [checking,setChecking]=useState(true);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  useEffect(()=>{
    let active=true;
    const check=async()=>{
      try{
        const supabase=createClient();
        const {data:{session},error:sessionError}=await supabase.auth.getSession();
        if(sessionError)throw sessionError;
        if(!session){router.replace("/login");return;}
      }catch{router.replace("/login");}
      finally{if(active)setChecking(false);}
    };
    void check();
    return()=>{active=false;};
  },[router]);
  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setError("");setNotice("");
    if(password.length<8){setError("Use at least 8 characters.");return;}
    if(password!==confirm){setError("The passwords do not match.");return;}
    setBusy(true);
    try{
      const supabase=createClient();
      const {error:updateError}=await supabase.auth.updateUser({password});
      if(updateError)throw updateError;
      setNotice("Password updated. Taking you to your workspace…");
      window.setTimeout(()=>router.replace("/dashboard"),900);
    }catch(err){setError(err instanceof Error?err.message:"Could not update your password.");}
    finally{setBusy(false);}
  };
  return <main className="auth-page">
    <Link href="/" className="brand auth-brand"><span className="brand-mark">F</span><span>FOGE<span className="brand-light"> STUDIO</span></span></Link>
    <section className="auth-card"><div className="eyebrow">ACCOUNT SECURITY</div><h1>Choose a new password.</h1><p className="auth-lede">Use a unique password with at least eight characters.</p>
      {checking?<p className="reminder-empty">Verifying reset session…</p>:<form onSubmit={submit} className="auth-form">
        <label>New password<input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label>
        <label>Confirm password<input type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Enter it again"/></label>
        {error&&<p className="auth-error" role="alert">{error}</p>}{notice&&<p className="auth-success" role="status">{notice}</p>}
        <button className="button button-primary auth-submit" disabled={busy}>{busy?"Updating…":"Update password ↗"}</button>
      </form>}
    </section>
    <footer className="auth-footer">© {new Date().getFullYear()} FOGE IO · Resume Studio</footer>
  </main>;
}
