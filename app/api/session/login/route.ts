import { NextResponse, type NextRequest } from "next/server";
import {
  backendJson,
  clearSessionCookies,
  errorBody,
  isTrustedMutation,
  setSessionCookies,
} from "@/lib/server/session";

export async function POST(request: NextRequest) {
  if (!isTrustedMutation(request))
    return NextResponse.json(
      errorBody(
        "FORBIDDEN",
        "This action was blocked for your security. Please refresh the page and try again."
      ),
      { status: 403 }
    );
  const input = (await request.json().catch(() => null)) as {
    phone?: unknown;
    password?: unknown;
  } | null;
  if (typeof input?.phone !== "string" || typeof input?.password !== "string") {
    return NextResponse.json(
      errorBody("VALIDATION_ERROR", "Enter your phone number and password"),
      { status: 400 }
    );
  }

  const login = await backendJson("/auth/login", {
    method: "POST",
    body: { phone: input.phone, password: input.password },
  });
  if (login.status !== 200 || !login.body.success)
    return NextResponse.json(login.body, { status: login.status });

  const { accessToken, refreshToken, user } = login.body.data;
  if (user.role !== "admin") {
    // The portal is for the administrator only: end the session the backend just created.
    await backendJson("/auth/logout", { method: "POST", token: accessToken, body: {} });
    const denied = NextResponse.json(
      errorBody(
        "NOT_ADMIN",
        "This portal is for the RichBake administrator. Sales reps use the RichBake Go app."
      ),
      { status: 403 }
    );
    clearSessionCookies(denied);
    return denied;
  }

  const response = NextResponse.json({ success: true, data: { user }, error: null });
  setSessionCookies(response, { accessToken, refreshToken });
  return response;
}
