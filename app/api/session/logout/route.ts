import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_COOKIE,
  backendJson,
  clearSessionCookies,
  errorBody,
  isTrustedMutation,
  REFRESH_COOKIE,
} from "@/lib/server/session";

/** Ends this browser's session on the RichBake API (other devices stay signed in). */
export async function POST(request: NextRequest) {
  if (!isTrustedMutation(request))
    return NextResponse.json(
      errorBody(
        "FORBIDDEN",
        "This action was blocked for your security. Please refresh the page and try again."
      ),
      { status: 403 }
    );
  let accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;

  // The access cookie lasts 15 minutes; if it has gone, refresh once so the server session is ended.
  if (!accessToken && refreshToken) {
    const refreshed = await backendJson("/auth/refresh", {
      method: "POST",
      body: { refreshToken },
    });
    if (refreshed.status === 200 && refreshed.body.success)
      accessToken = refreshed.body.data.accessToken;
  }
  if (accessToken)
    await backendJson("/auth/logout", { method: "POST", token: accessToken, body: {} });

  const response = NextResponse.json({ success: true, data: { loggedOut: true }, error: null });
  clearSessionCookies(response);
  return response;
}
