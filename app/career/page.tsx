"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

type Milestone = { id: string; title: string; description: string; due_date: string | null; completed_at: string | null; sort_order: number; created_at: string };
type Reminder = { id: string; title: string; body: string; remind_at: string; related_type: string | null; related_id: string | null; completed_at: string | null };
type NotificationPreferences = { email_enabled: boolean; push_enabled: boolean; timezone: string };
export default function CareerPage() {
  const [milestones,setMilestones]=useState<Milestone[]>([]);
  const [reminders,setReminders]=useState<Reminder[]>([]);
  const [userId,setUserId]=useState<string|null>(null);
  const [milestoneForm,setMilestoneForm]=useState({title:"",description:"",due_date:""});
  const [reminderForm,setReminderForm]=useState({title:"",body:"",remind_at:"",related_id:""});
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [notificationPrefs,setNotificationPrefs]=useState<NotificationPreferences>({email_enabled:false,push_enabled:false,timezone:"UTC"});
  const [notificationBusy,setNotificationBusy]=useState(false);\n  const [pushBusy,setPushBusy]=useState(false);
  const [notificationMessage,setNotificationMessage]=useState("");

  const load=useCallback(async()=>{
    try{
      const supabase=createClient();
      const {data:{user},error:authError}=await supabase.auth.getUser();
      if(authError) throw authError;
      if(!user) throw new Error("Please sign in to access career goals.");
      setUserId(user.id);
      const [m,r]=await Promise.all([
        supabase.from("career_milestones").select("*").eq("user_id",user.id).order("sort_order",{ascending:true}).order("created_at",{ascending:false}),
        supabase.from("career_reminders").select("*").eq("user_id",user.id).order("remind_at",{ascending:true}),
      ]);
      if(m.error) throw m.error;
      if(r.error) throw r.error;
      setMilestones((m.data||[]) as Milestone[]);
      setReminders((r.data||[]) as Reminder[]);
    }catch(err){setError(err instanceof Error?err.message:"Could not load career goals.");}
  },[]);
  useEffect(()=>{void load();},[load]);

  useEffect(()=>{
    let active=true;
    fetch("/api/notifications/preferences").then(async response=>{
      if(!response.ok) throw new Error("Notification settings are unavailable.");
      const result=await response.json();
      if(active && result.preferences) setNotificationPrefs(result.preferences);
    }).catch(()=>{ if(active) setNotificationMessage("Sign in to configure notification delivery."); });
    return()=>{active=false;};
  },[]);

  const togglePushNotifications=async()=>{
    setPushBusy(true);setNotificationMessage("");
    try{
      if(!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)){
        throw new Error("This browser does not support web push notifications.");
      }
      const registration=await navigator.serviceWorker.register("/sw.js");
      const existing=await registration.pushManager.getSubscription();
      if(existing){
        const response=await fetch("/api/notifications/push",{
          method:"DELETE",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({endpoint:existing.endpoint}),
        });
        if(!response.ok) throw new Error("Could not remove this device.");
        await existing.unsubscribe();
        const saved=await fetch("/api/notifications/preferences",{
          method:"PATCH",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({...notificationPrefs,push_enabled:false}),
        });
        if(!saved.ok) throw new Error("Could not update notification preferences.");
        setNotificationPrefs(current=>({...current,push_enabled:false}));
        setNotificationMessage("Push notifications disabled on this device.");
        return;
      }
      const vapidKey=process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if(!vapidKey) throw new Error("Push delivery is not configured for this deployment yet.");
      const permission=await Notification.requestPermission();
      if(permission!=="granted") throw new Error("Allow notifications in your browser to enable this device.");
      const padding="=".repeat((4-vapidKey.length%4)%4);
      const raw=window.atob((vapidKey+padding).replace(/-/g,"+").replace(/_/g,"/"));
      const applicationServerKey=Uint8Array.from(raw,character=>character.charCodeAt(0)).buffer;
      const subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey});
      const response=await fetch("/api/notifications/push",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(subscription),
      });
      if(!response.ok) throw new Error("Could not register this device for push notifications.");
      const saved=await fetch("/api/notifications/preferences",{
        method:"PATCH",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({...notificationPrefs,push_enabled:true}),
      });
      if(!saved.ok) throw new Error("Device registered, but preference could not be saved.");
      setNotificationPrefs(current=>({...current,push_enabled:true}));
      setNotificationMessage("This device is registered. Push delivery will start after the server-side VAPID sender is configured.");
    }catch(err){setNotificationMessage(err instanceof Error?err.message:"Could not update push settings.");}
    finally{setPushBusy(false);}
  };

  const saveNotificationPreferences=async()=>{
    setNotificationBusy(true);setNotificationMessage("");
    try{
      const response=await fetch("/api/notifications/preferences",{
        method:"PATCH",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(notificationPrefs),
      });
      const result=await response.json();
      if(!response.ok) throw new Error(result.error||"Could not save notification settings.");
      setNotificationPrefs(result.preferences);
      setNotificationMessage("Email reminder preference saved. Delivery begins after the provider is configured.");
    }catch(err){setNotificationMessage(err instanceof Error?err.message:"Could not save notification settings.");}
    finally{setNotificationBusy(false);}
  };

  const progress=useMemo(()=>({done:milestones.filter(x=>x.completed_at).length,total:milestones.length}),[milestones]);
  const addMilestone=async(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();if(!userId)return;setBusy(true);setError("");setNotice("");
    try{
      const supabase=createClient();
      const {data,error:saveError}=await supabase.from("career_milestones").insert({user_id:userId,title:milestoneForm.title.trim(),description:milestoneForm.description.trim(),due_date:milestoneForm.due_date||null,sort_order:milestones.length}).select().single();
      if(saveError)throw saveError;
      setMilestones(current=>[data as Milestone,...current]);setMilestoneForm({title:"",description:"",due_date:""});setNotice("Career milestone added.");
    }catch(err){setError(err instanceof Error?err.message:"Could not add milestone.");}finally{setBusy(false);}
  };
  const toggleMilestone=async(item:Milestone)=>{
    const completed_at=item.completed_at?null:new Date().toISOString();
    const supabase=createClient();
    const {error:updateError}=await supabase.from("career_milestones").update({completed_at,updated_at:new Date().toISOString()}).eq("id",item.id).eq("user_id",userId);
    if(updateError){setError(updateError.message);return;}
    setMilestones(current=>current.map(x=>x.id===item.id?{...x,completed_at}:x));
  };
  const deleteMilestone=async(item:Milestone)=>{
    if(!window.confirm("Delete milestone: "+item.title+"?"))return;
    const supabase=createClient();
    const {error:unlinkError}=await supabase.from("career_reminders").update({related_type:null,related_id:null}).eq("related_id",item.id).eq("user_id",userId);
    if(unlinkError){setError(unlinkError.message);return;}
    const {error:deleteError}=await supabase.from("career_milestones").delete().eq("id",item.id).eq("user_id",userId);
    if(deleteError){setError(deleteError.message);return;}
    setMilestones(current=>current.filter(x=>x.id!==item.id));
    setReminders(current=>current.map(x=>x.related_id===item.id?{...x,related_type:null,related_id:null}:x));
  };
  const addReminder=async(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();if(!userId)return;setBusy(true);setError("");setNotice("");
    try{
      const supabase=createClient();
      const {data,error:saveError}=await supabase.from("career_reminders").insert({
        user_id:userId,title:reminderForm.title.trim(),body:reminderForm.body.trim(),
        remind_at:new Date(reminderForm.remind_at).toISOString(),
        related_type:reminderForm.related_id?"milestone":null,related_id:reminderForm.related_id||null,
      }).select().single();
      if(saveError)throw saveError;
      setReminders(current=>[data as Reminder,...current].sort((a,b)=>a.remind_at.localeCompare(b.remind_at)));
      setReminderForm({title:"",body:"",remind_at:"",related_id:""});setNotice("Reminder saved. It will appear in your workspace.");
    }catch(err){setError(err instanceof Error?err.message:"Could not save reminder.");}finally{setBusy(false);}
  };
  const toggleReminder=async(item:Reminder)=>{
    const completed_at=item.completed_at?null:new Date().toISOString();
    const supabase=createClient();const {error:updateError}=await supabase.from("career_reminders").update({completed_at}).eq("id",item.id).eq("user_id",userId);
    if(updateError){setError(updateError.message);return;}
    setReminders(current=>current.map(x=>x.id===item.id?{...x,completed_at}:x));
  };
  const deleteReminder=async(item:Reminder)=>{
    const supabase=createClient();const {error:deleteError}=await supabase.from("career_reminders").delete().eq("id",item.id).eq("user_id",userId);
    if(deleteError){setError(deleteError.message);return;}
    setReminders(current=>current.filter(x=>x.id!==item.id));
  };

  return <div className="app-shell">
    <aside className="sidebar">
      <Link href="/" className="brand side-brand"><span className="brand-mark">F</span><span>FOGE<span className="brand-light"> STUDIO</span></span></Link>
      <div className="side-label">WORKSPACE</div><Link className="side-link" href="/dashboard"><span>▦</span> Overview</Link><Link className="side-link" href="/templates"><span>▤</span> Resume templates</Link><Link className="side-link" href="/builder"><span>✎</span> Resume builder</Link>
      <div className="side-label side-gap">CAREER TOOLS</div><Link className="side-link" href="/jobs"><span>⌕</span> Job tracker</Link><Link className="side-link" href="/interview"><span>✳</span> Interview prep</Link><Link className="side-link active" href="/career"><span>◎</span> Career goals</Link><Link className="side-link" href="/cover-letters"><span>▤</span> Cover letters</Link><Link className="side-link" href="/ats"><span>⌁</span> ATS analyzer</Link><Link className="side-link" href="/ai-writer"><span>✧</span> AI writer</Link>
      <div className="sidebar-bottom"><div className="help-card"><b>Small steps. Real momentum.</b><p>Turn career plans into trackable actions.</p><Link href="/jobs">View job pipeline ↗</Link></div><div className="profile-mini"><span>F</span><div><b>FOGE Workspace</b><small>Personal workspace</small></div></div></div>
    </aside>
    <main className="dashboard-main">
      <header className="dash-top"><div className="breadcrumb">Workspace <span>/</span> Career goals</div><Link className="text-link" href="/dashboard">Back to overview →</Link></header>
      <section className="dash-content career-content">
        <div className="welcome-row"><div><div className="eyebrow">CAREER DEVELOPMENT</div><h1>Make progress visible.</h1><p>Set meaningful milestones, keep deadlines in view and build consistent momentum.</p></div></div>
        <div className="stats-grid career-stats"><article className="stat-card"><span>MILESTONES</span><b>{progress.total.toString().padStart(2,"0")}</b><small>Career goals created</small></article><article className="stat-card"><span>COMPLETED</span><b>{progress.done.toString().padStart(2,"0")}</b><small>Milestones achieved</small></article><article className="stat-card"><span>REMAINING</span><b>{(progress.total-progress.done).toString().padStart(2,"0")}</b><small>Next steps to complete</small></article><article className="stat-card"><span>REMINDERS</span><b>{reminders.filter(x=>!x.completed_at).length.toString().padStart(2,"0")}</b><small>Open reminders</small></article></div>
        {error&&<p className="jobs-message error" role="alert">{error}</p>}{notice&&<p className="jobs-message success" role="status">{notice}</p>}
        <div className="career-grid">
          <section className="jobs-form-card">
            <div className="jobs-form-heading"><div><div className="eyebrow">GOAL SETTING</div><h2>Add a milestone</h2></div></div>
            <form onSubmit={addMilestone} className="jobs-form">
              <label>Milestone title<input required maxLength={140} value={milestoneForm.title} onChange={e=>setMilestoneForm({...milestoneForm,title:e.target.value})} placeholder="e.g. Complete cloud certification"/></label>
              <label>Description<textarea rows={3} maxLength={1200} value={milestoneForm.description} onChange={e=>setMilestoneForm({...milestoneForm,description:e.target.value})} placeholder="What does success look like?"/></label>
              <label>Target date<input type="date" value={milestoneForm.due_date} onChange={e=>setMilestoneForm({...milestoneForm,due_date:e.target.value})}/></label>
              <button className="button button-primary jobs-save" disabled={busy}>{busy?"Saving…":"Add milestone ↗"}</button>
            </form>
            <div className="career-progress"><div className="career-progress-head"><span>OVERALL PROGRESS</span><b>{progress.total?Math.round(progress.done/progress.total*100):0}%</b></div><div className="career-progress-track"><i style={{width:(progress.total?progress.done/progress.total*100:0)+"%"}}/></div></div>
          </section>
          <section className="jobs-list-panel">
            <div className="dash-section-head"><div><h2>Your milestones</h2><p>Check off each step as you make progress.</p></div></div>
            {milestones.length===0?<div className="empty-state jobs-empty"><h3>No milestones yet.</h3><p>Choose one meaningful next step and add it here.</p></div>:<div className="milestone-list">{milestones.map(item=><article className={"milestone-card "+(item.completed_at?"is-complete":"")} key={item.id}><button className="milestone-check" onClick={()=>void toggleMilestone(item)} aria-label={item.completed_at?"Mark incomplete":"Mark complete"}>{item.completed_at?"✓":""}</button><div className="milestone-copy"><b>{item.title}</b>{item.description&&<p>{item.description}</p>}{item.due_date&&<span>Target {new Date(item.due_date+"T00:00:00").toLocaleDateString()}</span>}</div><button className="milestone-delete" onClick={()=>void deleteMilestone(item)} aria-label="Delete milestone">×</button></article>)}</div>}
          </section>
        </div>
        <div className="jobs-list-panel career-reminders-panel">
          <div className="dash-section-head"><div><h2>Reminders</h2><p>Keep follow-ups and personal development tasks on your radar.</p></div></div>
          <form onSubmit={addReminder} className="reminder-form">
            <label>Reminder<input required value={reminderForm.title} onChange={e=>setReminderForm({...reminderForm,title:e.target.value})} placeholder="What do you need to remember?"/></label>
            <label>Date and time<input required type="datetime-local" value={reminderForm.remind_at} onChange={e=>setReminderForm({...reminderForm,remind_at:e.target.value})}/></label>
            <label>Related milestone<select value={reminderForm.related_id} onChange={e=>setReminderForm({...reminderForm,related_id:e.target.value})}><option value="">No link</option>{milestones.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
            <label>Details<input value={reminderForm.body} onChange={e=>setReminderForm({...reminderForm,body:e.target.value})} placeholder="Optional note"/></label>
            <button className="button button-dark" disabled={busy}>{busy?"Saving…":"Add reminder ＋"}</button>
          </form>
          {reminders.length===0?<p className="reminder-empty">No reminders yet.</p>:<div className="reminder-list">{reminders.map(item=><article className={"reminder-row "+(item.completed_at?"is-complete":"")} key={item.id}><button className="milestone-check" onClick={()=>void toggleReminder(item)} aria-label={item.completed_at?"Reopen reminder":"Complete reminder"}>{item.completed_at?"✓":""}</button><div><b>{item.title}</b><span>{new Date(item.remind_at).toLocaleString()}</span>{item.body&&<p>{item.body}</p>}</div><button className="milestone-delete" onClick={()=>void deleteReminder(item)} aria-label="Delete reminder">×</button></article>)}</div>}
          <p className="reminder-disclaimer">Reminders are stored in your workspace. Email delivery is optional and can be disabled here.</p>
        </div>
        <section className="jobs-list-panel career-reminders-panel">
          <div className="dash-section-head"><div><h2>Notification preferences</h2><p>Choose whether FOGE may email you when a reminder is due.</p></div></div>
          <div className="jobs-form">
            <label className="notification-toggle"><input type="checkbox" checked={notificationPrefs.email_enabled} onChange={e=>setNotificationPrefs(current=>({...current,email_enabled:e.target.checked}))}/> Enable reminder emails</label>
            <label>Time zone<select value={notificationPrefs.timezone} onChange={e=>setNotificationPrefs(current=>({...current,timezone:e.target.value}))}>
              {["UTC","Asia/Kolkata","Asia/Dhaka","Asia/Singapore","Europe/London","Europe/Berlin","America/New_York","America/Chicago","America/Denver","America/Los_Angeles","Australia/Sydney"].map(zone=><option key={zone} value={zone}>{zone}</option>)}
            </select></label>
            <button type="button" className="button button-primary jobs-save" disabled={notificationBusy} onClick={()=>void saveNotificationPreferences()}>{notificationBusy?"Saving…":"Save notification settings"}</button>
            <button type="button" className="button button-outline jobs-save" disabled={pushBusy} onClick={()=>void togglePushNotifications()}>{pushBusy?"Updating device…":notificationPrefs.push_enabled?"Disable push on this device":"Enable push on this device"}</button>
            {notificationMessage&&<p className="reminder-empty" role="status">{notificationMessage}</p>}
          </div>
          <p className="reminder-disclaimer">Push device registration is available. Server-side VAPID delivery still needs configuration. Email delivery requires the mail provider and scheduled job configuration.</p>
        </section>
      </section>
    </main>
  </div>;
}
