import { getUser } from "@netlify/identity";
import type { User } from "@netlify/identity";

export type Authed = { user: User; userId: string; email: string };

const noStore = { "Cache-Control": "no-store", "Content-Type": "application/json" };

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: noStore });
}

export function fail(message: string, status = 400): Response {
  return json({ error: message }, status);
}

/**
 * Resolves the logged-in Netlify Identity user from the verified session (nf_jwt cookie /
 * Authorization header). Returns a 401 Response when nobody is logged in.
 */
export async function requireUser(req: Request): Promise<Authed | Response> {
  const user = await getUser();
  if (!user || !user.id) return fail("Please log in to continue.", 401);

  // Reject state-changing requests from other origins (CSRF defence for cookie auth).
  if (req.method !== "GET" && req.method !== "HEAD") {
    const origin = req.headers.get("origin");
    if (!origin || origin !== new URL(req.url).origin) {
      return fail("Cross-origin request refused.", 403);
    }
    const type = req.headers.get("content-type") ?? "";
    if (req.method !== "DELETE" && !type.includes("application/json")) {
      return fail("Expected a JSON request body.", 415);
    }
  }
  return { user, userId: user.id, email: user.email ?? "" };
}

export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await req.json();
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function cleanInt(value: unknown, { min = 0, max = 2_000_000_000 } = {}): number | null {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isFinite(n) || !Number.isInteger(n)) return null;
  if (n < min || n > max) return null;
  return n;
}

export function parseId(value: string | undefined): number | null {
  if (!value || !/^\d{1,10}$/.test(value)) return null;
  return Number(value);
}
