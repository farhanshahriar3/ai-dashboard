import type { EmailOtpType } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { safeNextPath } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const EMAIL_LINK_TYPES: EmailOtpType[] = [
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
];

// A relative address keeps the visitor on the host they used, so the session
// cookie set here is the one sent with the next request.
function redirectTo(location: string) {
  return new Response(null, {
    status: 303,
    headers: { Location: location, "Cache-Control": "no-store" },
  });
}

/** Finishes email confirmation, password recovery and OAuth sign-in. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = EMAIL_LINK_TYPES.find((t) => t === params.get("type"));
  const next = type === "recovery" ? "/reset-password" : safeNextPath(params.get("next"));

  if (code || (tokenHash && type)) {
    const supabase = createSupabaseServerClient();
    const { error } = code
      ? await supabase.auth.exchangeCodeForSession(code)
      : await supabase.auth.verifyOtp({ token_hash: tokenHash!, type: type! });

    if (!error) return redirectTo(next);
    console.error("Sign-in link failed:", error.message);
  }

  return redirectTo("/login?error=link");
}
