import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_COOKIE,
  backendJson,
  errorBody,
  isTrustedMutation,
  setSessionCookies,
} from "@/lib/server/session";

/**
 * The API ends every session on a password change and returns a fresh pair for this browser.
 * Those tokens go straight into HttpOnly cookies and are never returned to the page.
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
  const token = request.cookies.get(ACCESS_COOKIE)?.value;
  if (!token)
    return NextResponse.json(errorBody("UNAUTHENTICATED", "Login required"), { status: 401 });
  const input = (await request.json().catch(() => null)) as {
    currentPassword?: unknown;
    newPassword?: unknown;
  } | null;

  const result = await backendJson("/auth/change-password", {
    method: "POST",
    token,
    body: { currentPassword: input?.currentPassword, newPassword: input?.newPassword },
  });
  if (result.status !== 200 || !result.body.success)
    return NextResponse.json(result.body, { status: result.status });

  const response = NextResponse.json({ success: true, data: { changed: true }, error: null });
  setSessionCookies(response, result.body.data);
  return response;
}
