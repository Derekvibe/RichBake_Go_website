import { NextResponse, type NextRequest } from "next/server";
import {
  backendJson,
  clearSessionCookies,
  errorBody,
  isTrustedMutation,
  REFRESH_COOKIE,
  setSessionCookies,
} from "@/lib/server/session";

/**
 * Rotates the session. The browser serialises calls (Web Locks), because presenting the same
 * refresh token twice makes the RichBake API revoke the session as a suspected token theft.
 */
export async function POST(request: NextRequest) {
  if (!isTrustedMutation(request))
    return NextResponse.json(
      errorBody(
        "FORBIDDEN",
        "This action was blocked for your security. Please refresh the page and try again."
      ),
      { status: 403 }
    );
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) {
    const response = NextResponse.json(
      errorBody("SESSION_EXPIRED", "Your sign-in has expired. Please sign in again."),
      {
        status: 401,
      }
    );
    clearSessionCookies(response);
    return response;
  }

  const result = await backendJson("/auth/refresh", { method: "POST", body: { refreshToken } });
  if (result.status === 200 && result.body.success) {
    const response = NextResponse.json({ success: true, data: { refreshed: true }, error: null });
    setSessionCookies(response, result.body.data);
    return response;
  }
  const response = NextResponse.json(result.body, { status: result.status });
  // Only a definitive rejection ends the session; a network error keeps it for a retry.
  if (result.status === 401) clearSessionCookies(response);
  return response;
}
