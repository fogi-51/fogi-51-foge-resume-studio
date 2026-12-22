import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function redirectNoStore(destination: URL) {
  const response = NextResponse.redirect(destination);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Pragma", "no-cache");
  return response;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const requestedNext = url.searchParams.get("next") || "/dashboard";
  const destination = new URL(requestedNext, url.origin);
  const next = destination.origin === url.origin ? destination : new URL("/dashboard", url.origin);

  if (!code) {
    return redirectNoStore(new URL("/login?error=auth_callback_failed", url.origin));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return redirectNoStore(new URL("/login?error=auth_callback_failed", url.origin));
  }

  return redirectNoStore(next);
}
