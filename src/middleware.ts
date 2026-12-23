import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnvironment } from "@/lib/supabase/env";

// Next.js only loads this file from src/ because the app lives in src/app.
// It renews the session cookie and keeps signed-out visitors off every page
// that is not listed here. Database access is still decided by RLS.
const PUBLIC_PATHS = ["/login", "/auth/callback"];

export async function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  // Supabase sends people to the site root when a redirect address is not on
  // its allow list. Pass those links on instead of losing them.
  if (pathname === "/" && (searchParams.has("code") || searchParams.has("error_description"))) {
    const target = request.nextUrl.clone();
    target.pathname = "/auth/callback";
    return NextResponse.redirect(target);
  }

  const { url, anonKey } = getSupabaseEnvironment();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  // getClaims verifies the token. A session that cannot be verified counts as
  // signed out.
  const { data, error } = await supabase.auth.getClaims();
  if (error && error.name !== "AuthSessionMissingError") {
    console.error("Supabase session check failed:", error.message);
  }
  const isSignedIn = Boolean(data?.claims);

  const redirectTo = (path: string, next?: string) => {
    const target = request.nextUrl.clone();
    target.pathname = path;
    target.search = "";
    if (next && next !== "/") target.searchParams.set("next", next);
    const redirect = NextResponse.redirect(target);
    // Keep any cookie that was just renewed or cleared.
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  };

  if (!isSignedIn && !PUBLIC_PATHS.includes(pathname)) {
    return redirectTo("/login", pathname);
  }
  if (isSignedIn && pathname === "/login") {
    return redirectTo("/");
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
