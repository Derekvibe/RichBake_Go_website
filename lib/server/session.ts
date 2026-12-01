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
/** A sign-in lasts 7 days from signing in; the server sets the exact end inside the refresh token. */
const SESSION_MAX_AGE = 7 * 24 * 60 * 60;

/** Seconds until the refresh token expires, so the cookies end exactly when the sign-in does. */
function secondsUntilExpiry(refreshToken: string) {
  try {
    const payload = JSON.parse(
      Buffer.from(refreshToken.split(".")[1] ?? "", "base64url").toString("utf8")
    ) as { exp?: number };
    if (typeof payload.exp === "number")
      return Math.max(0, Math.min(SESSION_MAX_AGE, Math.floor(payload.exp - Date.now() / 1000)));
  } catch {
    // Not a readable token; fall back to the standard limit.
  }
  return SESSION_MAX_AGE;
}

export type BackendConfig = { ok: true; url: string } | { ok: false; problem: string };

/**
 * Reads RICHBAKE_API_URL. Copy-paste artefacts (spaces, surrounding quotes, trailing slashes) are
 * tolerated; anything else is reported precisely so a misconfigured deployment is easy to fix.
 */
export function backendConfig(): BackendConfig {
  const raw = process.env.RICHBAKE_API_URL;
  if (!raw || !raw.trim()) return { ok: false, problem: "RICHBAKE_API_URL is not set" };
  const value = raw
    .trim()
    .replace(/^["']+|["']+$/g, "")
    .trim()
    .replace(/\/+$/, "");
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return { ok: false, problem: "RICHBAKE_API_URL is not a valid URL" };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { ok: false, problem: "RICHBAKE_API_URL must start with https://" };
  }
  if (!url.pathname.endsWith("/api/v1")) {
    return { ok: false, problem: "RICHBAKE_API_URL must end with /api/v1" };
  }
  return { ok: true, url: value };
}

export function backendUrl(): string {
  const config = backendConfig();
  if (!config.ok) throw new Error(config.problem);
  return config.url;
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
  const sessionMaxAge = secondsUntilExpiry(tokens.refreshToken);
  response.cookies.set(ACCESS_COOKIE, tokens.accessToken, { ...base, maxAge: ACCESS_MAX_AGE });
  response.cookies.set(REFRESH_COOKIE, tokens.refreshToken, {
    ...base,
    maxAge: sessionMaxAge,
    path: "/api/session",
  });
  response.cookies.set(SESSION_HINT_COOKIE, "1", { ...base, maxAge: sessionMaxAge });
}

export function clearSessionCookies(response: NextResponse) {
  response.cookies.set(ACCESS_COOKIE, "", { path: "/", maxAge: 0 });
  response.cookies.set(REFRESH_COOKIE, "", { path: "/api/session", maxAge: 0 });
  response.cookies.set(SESSION_HINT_COOKIE, "", { path: "/", maxAge: 0 });
}

export type BackendError = {
  code: string;
  message: string;
  details?: unknown;
  retryAfter?: number;
};
export type BackendResult = { status: number; body: BackendEnvelope };
export type BackendEnvelope = {
  success: boolean;
  data: any; // eslint-disable-line @typescript-eslint/no-explicit-any -- shape depends on the endpoint
  meta?: unknown;
  error: BackendError | null;
};

/** Seconds until a rate limit resets, from the API's standard rate-limit headers. */
export function retryAfterSeconds(response: Response) {
  for (const header of ["retry-after", "ratelimit-reset"]) {
    const seconds = Number(response.headers.get(header));
    if (Number.isFinite(seconds) && seconds > 0) return Math.ceil(seconds);
  }
  return undefined;
}

/**
 * Calls the RichBake API. Failures that never reach the API (bad configuration, DNS, refused
 * connection, timeout) are logged with their real cause, visible in the hosting provider's logs.
 */
export async function callBackend(
  pathAndQuery: string,
  init: RequestInit & { timeoutMs?: number }
): Promise<{ ok: true; response: Response } | { ok: false; result: BackendResult }> {
  const config = backendConfig();
  if (!config.ok) {
    console.error(`[richbake-admin] ${config.problem}`);
    return {
      ok: false,
      result: {
        status: 500,
        body: errorBody(
          "PORTAL_MISCONFIGURED",
          // The exact cause is in the hosting logs (logged above) for whoever maintains the site.
          "The website can't reach the RichBake server because of a setup problem. Please contact the person who maintains the website."
        ),
      },
    };
  }
  const target = `${config.url}${pathAndQuery}`;
  try {
    const response = await fetch(target, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(init.timeoutMs ?? 20_000),
    });
    return { ok: true, response };
  } catch (error) {
    const err = error as Error & { cause?: { code?: string; message?: string } };
    const timedOut = err.name === "TimeoutError" || err.name === "AbortError";
    console.error(
      `[richbake-admin] ${init.method ?? "GET"} ${new URL(target).host}${new URL(target).pathname} failed: ${err.name}: ${err.message}${err.cause ? ` (cause: ${err.cause.code ?? ""} ${err.cause.message ?? ""})` : ""}`
    );
    return {
      ok: false,
      result: {
        status: timedOut ? 504 : 502,
        body: errorBody(
          "BACKEND_UNAVAILABLE",
          timedOut
            ? "The RichBake server is taking too long to answer. Please try again in a moment."
            : "The RichBake server can't be reached right now. Please try again in a moment."
        ),
      },
    };
  }
}

/** Builds the error for an API answer that is not a RichBake JSON envelope. */
export function unexpectedResponse(status: number): BackendResult {
  console.error(`[richbake-admin] API answered HTTP ${status} without a JSON body`);
  return {
    status: 502,
    body: errorBody(
      "BACKEND_BAD_RESPONSE",
      "The RichBake server gave an unexpected answer. Please try again in a moment, or contact the person who maintains the website if it keeps happening."
    ),
  };
}

/** JSON request to the RichBake API from the portal server. */
export async function backendJson(
  path: string,
  init: { method: string; token?: string; body?: unknown }
): Promise<BackendResult> {
  const call = await callBackend(path, {
    method: init.method,
    headers: {
      Accept: "application/json",
      ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  if (!call.ok) return call.result;
  const body = (await call.response.json().catch(() => null)) as BackendEnvelope | null;
  if (!body || typeof body.success !== "boolean") return unexpectedResponse(call.response.status);
  if (call.response.status === 429 && body.error) {
    body.error.retryAfter = retryAfterSeconds(call.response);
  }
  return { status: call.response.status, body };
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
