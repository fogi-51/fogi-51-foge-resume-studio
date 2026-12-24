import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

function privateNoStore(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Pragma", "no-cache");
  return response;
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  // The resume builder is intentionally public: guests can create local drafts.
  // Account workspaces require authentication and an explicitly selected active plan.
  const planProtectedPath = pathname.startsWith("/dashboard") || pathname.startsWith("/jobs") || pathname.startsWith("/interview") || pathname.startsWith("/career") || pathname.startsWith("/cover-letters") || pathname.startsWith("/ats") || pathname.startsWith("/ai-writer");
  const authProtectedPath = planProtectedPath || pathname === "/reset-password";
  const loginPath = pathname === "/login";
  if (!authProtectedPath && !loginPath) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    if (authProtectedPath) {
      const login = request.nextUrl.clone();
      login.pathname = "/login";
      login.searchParams.set("next", pathname);
      return privateNoStore(NextResponse.redirect(login));
    }
    return privateNoStore(response);
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();

  if (!user && authProtectedPath) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.searchParams.set("next", pathname);
    return privateNoStore(NextResponse.redirect(login));
  }

  // Preview deployments grant temporary beta access after authentication; production still requires an active plan.
  const previewBeta = process.env.VERCEL_ENV === "preview";
  if (user && planProtectedPath && !previewBeta) {
    const { data: selection, error: selectionError } = await supabase
      .from("user_subscriptions")
      .select("tier,current_end")
      .eq("user_id", user.id)
      .eq("status", "active")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const endTime = selection?.current_end ? new Date(selection.current_end).getTime() : null;
    const hasSelectedPlan = !selectionError && !!selection && (!endTime || endTime > Date.now());
    if (!hasSelectedPlan) {
      const plans = request.nextUrl.clone();
      plans.pathname = "/";
      plans.search = "?plan=required";
      plans.hash = "pricing";
      return privateNoStore(NextResponse.redirect(plans));
    }
  }

  if (user && loginPath && request.nextUrl.searchParams.get("plan") !== "free") {
    const dashboard = request.nextUrl.clone();
    dashboard.pathname = "/dashboard";
    dashboard.search = "";
    return privateNoStore(NextResponse.redirect(dashboard));
  }

  return privateNoStore(response);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
