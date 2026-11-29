import { NextResponse } from "next/server";
import { backendConfig } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/**
 * Deployment check: is RICHBAKE_API_URL set correctly, and does the API answer from this server?
 * Reports only the API host (already public in the mobile app), never secrets.
 */
export async function GET() {
  const config = backendConfig();
  if (!config.ok) {
    return NextResponse.json(
      { portal: "ok", api: { configured: false, problem: config.problem } },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
  const healthUrl = `${new URL(config.url).origin}/health`;
  const host = new URL(config.url).host;
  try {
    const started = Date.now();
    const response = await fetch(healthUrl, {
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await response.json().catch(() => null)) as {
      data?: { status?: string; db?: string };
    } | null;
    return NextResponse.json(
      {
        portal: "ok",
        api: {
          configured: true,
          host,
          reachable: true,
          httpStatus: response.status,
          status: body?.data?.status ?? "unknown",
          database: body?.data?.db ?? "unknown",
          responseMs: Date.now() - started,
        },
      },
      { status: response.ok ? 200 : 502, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    const err = error as Error & { cause?: { code?: string } };
    return NextResponse.json(
      {
        portal: "ok",
        api: { configured: true, host, reachable: false, error: err.cause?.code ?? err.name },
      },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
