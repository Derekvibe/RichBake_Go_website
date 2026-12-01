/**
 * Browser API client. Every call goes to the portal's own `/api/rb/*` proxy, which attaches the
 * RichBake session from HttpOnly cookies. Responses use the RichBake envelope
 * `{ success, data, meta?, error }`.
 */

export type ListMeta = { page: number; limit: number; total: number; totalPages: number };
export type ListResult<T> = { items: T[]; meta: ListMeta };

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
    /** Seconds until the API's rate limit allows another attempt. */
    public retryAfter?: number
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;
type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  query?: Query;
  body?: unknown;
};

const CLIENT_HEADER = { "X-RB-Client": "portal" } as const;

export function buildQuery(query?: Query) {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

let refreshInFlight: Promise<boolean> | null = null;

async function refreshOnce(): Promise<boolean> {
  const run = async () => {
    const response = await fetch("/api/session/refresh", {
      method: "POST",
      headers: CLIENT_HEADER,
      credentials: "same-origin",
    });
    return response.ok;
  };
  // Serialise across tabs: two refreshes with the same token would revoke the session.
  if (typeof navigator !== "undefined" && navigator.locks)
    return navigator.locks.request("richbake-session-refresh", run);
  return run();
}

/** Refreshes the session once, sharing a single attempt between concurrent callers. */
export function refreshSession() {
  refreshInFlight ??= refreshOnce().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

function redirectTo(path: string) {
  if (typeof window !== "undefined" && window.location.pathname !== path)
    window.location.assign(path);
}

async function send(
  path: string,
  options: RequestOptions,
  retried: boolean,
  base = "/api/rb"
): Promise<{ data: unknown; meta?: ListMeta }> {
  const method = options.method ?? "GET";
  const isForm = typeof FormData !== "undefined" && options.body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(`${base}${path}${buildQuery(options.query)}`, {
      method,
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        ...(method !== "GET" ? CLIENT_HEADER : {}),
        ...(options.body !== undefined && !isForm ? { "Content-Type": "application/json" } : {}),
      },
      body:
        options.body === undefined
          ? undefined
          : isForm
            ? (options.body as FormData)
            : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "You're not connected to the internet. Please check your connection and try again."
    );
  }

  const payload = (await response.json().catch(() => null)) as {
    success?: boolean;
    data?: unknown;
    meta?: ListMeta;
    error?: { code: string; message: string; details?: unknown } | null;
  } | null;

  if (response.ok && payload?.success) return { data: payload.data, meta: payload.meta };

  const code = payload?.error?.code ?? "UNKNOWN_ERROR";
  const message = payload?.error?.message ?? "Something went wrong. Try again.";

  if (
    response.status === 401 &&
    !retried &&
    (code === "UNAUTHENTICATED" || code === "INVALID_TOKEN")
  ) {
    if (await refreshSession()) return send(path, options, true, base);
    redirectTo("/login?reason=expired");
  } else if (response.status === 401) {
    redirectTo("/login?reason=expired");
  } else if (code === "PASSWORD_CHANGE_REQUIRED") {
    redirectTo("/change-password");
  } else if (code === "ACCOUNT_INACTIVE") {
    await fetch("/api/session/logout", { method: "POST", headers: CLIENT_HEADER }).catch(
      () => undefined
    );
    redirectTo("/login?reason=inactive");
  }
  throw new ApiError(response.status, code, message, payload?.error?.details);
}

export async function apiGet<T>(path: string, query?: Query): Promise<T> {
  return (await send(path, { query }, false)).data as T;
}

export async function apiList<T>(path: string, query?: Query): Promise<ListResult<T>> {
  const result = await send(path, { query }, false);
  const items = (result.data ?? []) as T[];
  return {
    items,
    meta: result.meta ?? { page: 1, limit: items.length, total: items.length, totalPages: 1 },
  };
}

export async function apiSend<T>(
  method: "POST" | "PATCH" | "DELETE",
  path: string,
  body?: unknown
): Promise<T> {
  return (await send(path, { method, body }, false)).data as T;
}

/** Fetches every page of a list (the API caps `limit` at 100). Used for exports and pickers. */
export async function apiListAll<T>(path: string, query?: Query, maxPages = 50): Promise<T[]> {
  const all: T[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const { items, meta } = await apiList<T>(path, { ...query, page, limit: 100 });
    all.push(...items);
    if (page >= meta.totalPages) break;
  }
  return all;
}

/** Password change runs through the session layer so the re-issued tokens stay in cookies. */
export async function changePassword(body: { currentPassword: string; newPassword: string }) {
  await send("/change-password", { method: "POST", body }, false, "/api/session");
}

export async function sessionRequest<T>(
  path: "/api/session/login" | "/api/session/logout",
  body?: unknown
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      credentials: "same-origin",
      headers: { ...CLIENT_HEADER, "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "You're not connected to the internet. Please check your connection and try again."
    );
  }
  const payload = (await response.json().catch(() => null)) as {
    success?: boolean;
    data?: T;
    error?: { code: string; message: string; retryAfter?: number };
  } | null;
  if (response.ok && payload?.success) return payload.data as T;
  throw new ApiError(
    response.status,
    payload?.error?.code ?? "UNKNOWN_ERROR",
    payload?.error?.message ?? "Something went wrong. Try again.",
    undefined,
    payload?.error?.retryAfter ?? (Number(response.headers.get("retry-after")) || undefined)
  );
}

export function errorMessage(error: unknown, fallback = "Something went wrong. Please try again.") {
  if (error instanceof ApiError) return error.message;
  return fallback;
}
