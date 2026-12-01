import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_COOKIE,
  callBackend,
  errorBody,
  isTrustedMutation,
  retryAfterSeconds,
  unexpectedResponse,
} from "@/lib/server/session";

/**
 * Forwards portal requests to the RichBake API with the session's access token. It adds no
 * business logic: the API validates and authorises every call. Only the routes the portal
 * uses are reachable; anything else (for example /internal/jobs) is refused here.
 */
const ALLOWED: Array<{ methods: string[]; pattern: RegExp }> = [
  { methods: ["GET"], pattern: /^auth\/me$/ },
  { methods: ["GET", "POST"], pattern: /^users$/ },
  { methods: ["GET", "PATCH", "DELETE"], pattern: /^users\/[a-f\d]{24}$/i },
  { methods: ["PATCH"], pattern: /^users\/[a-f\d]{24}\/status$/i },
  { methods: ["POST"], pattern: /^users\/[a-f\d]{24}\/reset-password$/i },
  { methods: ["GET", "POST"], pattern: /^products$/ },
  { methods: ["GET", "PATCH"], pattern: /^products\/[a-f\d]{24}$/i },
  { methods: ["PATCH"], pattern: /^products\/[a-f\d]{24}\/status$/i },
  { methods: ["GET"], pattern: /^stock\/(warehouse|low|movements|overview)$/ },
  { methods: ["GET"], pattern: /^stock-requests(\/pending-count)?$/ },
  { methods: ["POST"], pattern: /^stock-requests\/[a-f\d]{24}\/(fulfil|decline)$/i },
  { methods: ["GET"], pattern: /^stock\/reps\/[a-f\d]{24}$/i },
  { methods: ["POST"], pattern: /^stock\/(restock|issue|return|adjust)$/ },
  { methods: ["GET"], pattern: /^customers$/ },
  { methods: ["GET"], pattern: /^customers\/[a-f\d]{24}$/i },
  { methods: ["GET"], pattern: /^orders(\/cancelled)?$/ },
  { methods: ["GET"], pattern: /^orders\/[a-f\d]{24}(\/receipt)?$/i },
  { methods: ["POST"], pattern: /^orders\/[a-f\d]{24}\/cancel$/i },
  { methods: ["GET", "POST"], pattern: /^receipt-books$/ },
  { methods: ["PATCH"], pattern: /^receipt-books\/[a-f\d]{24}\/void$/i },
  { methods: ["GET"], pattern: /^notifications(\/unread-count|\/preferences)?$/ },
  { methods: ["PATCH"], pattern: /^notifications\/preferences$/ },
  { methods: ["POST"], pattern: /^notifications\/read-all$/ },
  { methods: ["PATCH"], pattern: /^notifications\/[a-f\d]{24}\/read$/i },
  {
    methods: ["GET"],
    pattern:
      /^reports\/(dashboard|sales\/overview|leaderboard\/reps|products\/top|customers\/top|customers\/preferred-time)$/,
  },
  { methods: ["GET"], pattern: /^reports\/sales\/reps\/[a-f\d]{24}$/i },
];

/** Product pictures are limited to 2 MB by the API; allow headroom for multipart overhead. */
const MAX_BODY_BYTES = 3 * 1024 * 1024;

type Context = { params: Promise<{ path: string[] }> };

async function forward(request: NextRequest, context: Context) {
  const path = (await context.params).path.join("/");
  const method = request.method;
  if (!ALLOWED.some((rule) => rule.methods.includes(method) && rule.pattern.test(path))) {
    return NextResponse.json(
      errorBody("NOT_FOUND", "This page or action is not available. Please refresh and try again."),
      { status: 404 }
    );
  }
  if (method !== "GET" && !isTrustedMutation(request)) {
    return NextResponse.json(
      errorBody(
        "FORBIDDEN",
        "This action was blocked for your security. Please refresh the page and try again."
      ),
      { status: 403 }
    );
  }
  const token = request.cookies.get(ACCESS_COOKIE)?.value;
  if (!token)
    return NextResponse.json(errorBody("UNAUTHENTICATED", "Login required"), { status: 401 });

  const headers: Record<string, string> = {
    Accept: "application/json",
    Authorization: `Bearer ${token}`,
  };
  const contentType = request.headers.get("content-type");
  let body: ArrayBuffer | undefined;
  if (method !== "GET") {
    const declared = Number(request.headers.get("content-length") ?? 0);
    if (declared > MAX_BODY_BYTES)
      return NextResponse.json(errorBody("PAYLOAD_TOO_LARGE", "Request body is too large"), {
        status: 413,
      });
    body = await request.arrayBuffer();
    if (body.byteLength > MAX_BODY_BYTES)
      return NextResponse.json(errorBody("PAYLOAD_TOO_LARGE", "Request body is too large"), {
        status: 413,
      });
    if (contentType) headers["Content-Type"] = contentType;
  }

  const call = await callBackend(`/${path}${request.nextUrl.search}`, {
    method,
    headers,
    body: body && body.byteLength ? body : undefined,
    timeoutMs: 30_000,
  });
  if (!call.ok) return NextResponse.json(call.result.body, { status: call.result.status });
  const upstream = call.response;
  const type = upstream.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) {
    const failure = unexpectedResponse(upstream.status);
    return NextResponse.json(failure.body, { status: failure.status });
  }
  const retryAfter = upstream.status === 429 ? retryAfterSeconds(upstream) : undefined;
  return new NextResponse(await upstream.text(), {
    status: upstream.status,
    headers: {
      "Content-Type": type,
      "Cache-Control": "no-store",
      ...(retryAfter ? { "Retry-After": String(retryAfter) } : {}),
    },
  });
}

export { forward as GET, forward as POST, forward as PATCH, forward as DELETE };
