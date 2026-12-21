import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { safeReturnPath } from "../../../lib/navigation";

const emailOtpTypes = ["signup", "invite", "magiclink", "recovery", "email_change", "email"] as const;
type EmailOtpType = (typeof emailOtpTypes)[number];

function isEmailOtpType(value: string | null): value is EmailOtpType {
  return value !== null && emailOtpTypes.some((type) => type === value);
}

function loginRedirect(request: NextRequest, result: "expired" | "failed") {
  const redirect = new URL("/login", request.nextUrl.origin);
  const next = safeReturnPath(request.nextUrl.searchParams.get("next"), request.nextUrl.origin);
  if (next) redirect.searchParams.set("next", next);
  redirect.searchParams.set("confirmation", result);
  return NextResponse.redirect(redirect);
}

function isExpiredLink(code: string | null, description: string | null) {
  const details = `${code ?? ""} ${description ?? ""}`.toLowerCase();
  return ["otp_expired", "expired", "already been used", "already used", "invalid", "one-time token not found", "token not found"]
    .some((part) => details.includes(part));
}

async function clearAuthSessionCookies() {
  const cookieStore = await cookies();
  for (const { name } of cookieStore.getAll()) {
    if (/^sb-.+-auth-token(?:\.\d+)?$/.test(name)) {
      cookieStore.set(name, "", { path: "/", maxAge: 0 });
    }
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const providerError = searchParams.get("error_code") ?? searchParams.get("error");
  if (providerError) {
    return loginRedirect(
      request,
      isExpiredLink(providerError, searchParams.get("error_description")) ? "expired" : "failed"
    );
  }

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const otpType = searchParams.get("type");

  try {
    const supabase = await createSupabaseServerClient();
    let confirmationError: { code?: string; message: string; status?: number } | null = null;
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      confirmationError = error;
    } else if (tokenHash && isEmailOtpType(otpType)) {
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: otpType });
      confirmationError = error;
    } else {
      return loginRedirect(request, "expired");
    }

    if (confirmationError) {
      console.error("[auth:confirmation] Supabase confirmation failed", {
        code: confirmationError.code ?? "unknown",
        status: confirmationError.status ?? null,
        message: confirmationError.message
      });
      return loginRedirect(request, isExpiredLink(confirmationError.code ?? null, confirmationError.message) ? "expired" : "failed");
    }

    const next = safeReturnPath(searchParams.get("next"), request.nextUrl.origin);
    if (next && new URL(next, request.nextUrl.origin).pathname === "/reset-password") {
      return NextResponse.redirect(new URL(next, request.nextUrl.origin));
    }

    try {
      const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
      if (signOutError) {
        console.error("[auth:confirmation] Local session cleanup failed", {
          code: signOutError.code ?? "unknown",
          status: signOutError.status ?? null,
          message: signOutError.message
        });
      }
    } catch (cleanupFailure) {
      console.error("[auth:confirmation] Local session cleanup failed", {
        name: cleanupFailure instanceof Error ? cleanupFailure.name : "UnknownError"
      });
    }
    await clearAuthSessionCookies();

    return NextResponse.redirect(new URL("/login?confirmed=1", request.nextUrl.origin));
  } catch (callbackFailure) {
    console.error("[auth:confirmation] Confirmation callback could not be completed", {
      name: callbackFailure instanceof Error ? callbackFailure.name : "UnknownError"
    });
    return loginRedirect(request, "failed");
  }
}
