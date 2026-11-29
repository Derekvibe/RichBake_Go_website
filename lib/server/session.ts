import "server-only";
import type { NextRequest, NextResponse } from "next/server";

/**
 * Server-only session helpers. RichBake access and refresh tokens live exclusively in HttpOnly
 * cookies on the portal's own origin; browser JavaScript never sees them.
 */

export const ACCESS_COOKIE = "rb_at";
export const REFRESH_COOKIE = "rb_rt";
/** Non-secret marker that tells the page guard a session exists. Holds no token. */
export const SESSION_HINT_COOKIE = "rb_session";

const ACCESS_MAX_AGE = 15 * 60;
const REFRESH_MAX_AGE = 30 * 24 * 60 * 60;

export function backendUrl(): string {
  const value = process.env.RICHBAKE_API_URL;
  if (!value) throw new Error("RICHBAKE_API_URL is not configured");
  return value.replace(/\/+$/, "");
}

function secureCookies() {
  const setting = process.env.SESSION_COOKIE_SECURE;
  if (setting === "false") return false;
  if (setting === "true") return true;
  return process.env.NODE_ENV === "production";
}

export type TokenPair = { accessToken: string; refreshToken: string };

export function setSessionCookies(response: NextResponse, tokens: TokenPair) {
  const base = { httpOnly: true, secure: secureCookies(), sameSite: "strict" as const, path: "/" };
  response.cookies.set(ACCESS_COOKIE, tokens.accessToken, { ...base, maxAge: ACCESS_MAX_AGE });
  response.cookies.set(REFRESH_COOKIE, tokens.refreshToken, {
    ...base,
    maxAge: REFRESH_MAX_AGE,
    path: "/api/session",
  });
  response.cookies.set(SESSION_HINT_COOKIE, "1", { ...base, maxAge: REFRESH_MAX_AGE });
}

export function clearSessionCookies(response: NextResponse) {
  response.cookies.set(ACCESS_COOKIE, "", { path: "/", maxAge: 0 });
  response.cookies.set(REFRESH_COOKIE, "", { path: "/api/session", maxAge: 0 });
  response.cookies.set(SESSION_HINT_COOKIE, "", { path: "/", maxAge: 0 });
}

export type BackendResult = { status: number; body: BackendEnvelope };
export type BackendEnvelope = {
  success: boolean;
  data: any; // eslint-disable-line @typescript-eslint/no-explicit-any -- shape depends on the endpoint
  meta?: unknown;
  error: { code: string; message: string; details?: unknown } | null;
};

const UNREACHABLE: BackendEnvelope = {
  success: false,
  data: null,
  error: {
    code: "BACKEND_UNAVAILABLE",
    message: "The RichBake server could not be reached. Try again shortly.",
  },
};

/** JSON request to the RichBake API from the portal server. */
export async function backendJson(
  path: string,
  init: { method: string; token?: string; body?: unknown }
): Promise<BackendResult> {
  try {
    const response = await fetch(`${backendUrl()}${path}`, {
      method: init.method,
      headers: {
        Accept: "application/json",
        ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const body = (await response.json().catch(() => null)) as BackendEnvelope | null;
    return { status: response.status, body: body ?? UNREACHABLE };
  } catch {
    return { status: 502, body: UNREACHABLE };
  }
}

/**
 * Rejects state-changing requests that do not come from the portal's own pages. Cookies are
 * already SameSite=Strict; this adds an Origin check and a custom header that cross-site forms
 * cannot send.
 */
export function isTrustedMutation(request: NextRequest) {
  if (request.headers.get("x-rb-client") !== "portal") return false;
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function errorBody(code: string, message: string): BackendEnvelope {
  return { success: false, data: null, error: { code, message } };
}
