// hj-api: the 31 server functions of Bharose Health Jobs behind one HTTPS address.
// Request:  POST { "fn": "<name>", "data": <input> }
// Response: { "ok": true, "result": ... }  or  { "ok": false, "error": { "message": "..." } }
// The functions are the app's own code (src/lib/*.functions.ts), unchanged.
import * as jobs from "../../src/lib/bharosearch.functions";
import * as urgent from "../../src/lib/urgent-chat.functions";
import * as login from "../../src/lib/whatsapp-login.functions";
import * as proof from "../../src/lib/whatsapp-proof.functions";
import type { HjServerFn } from "./shim-start";

const registry = new Map<string, HjServerFn>();
for (const module of [jobs, urgent, login, proof] as Record<string, unknown>[]) {
  for (const [name, value] of Object.entries(module)) {
    if (value && typeof value === "object" && (value as HjServerFn).__hj === true) {
      if (registry.has(name)) throw new Error(`Two server functions are named ${name}.`);
      registry.set(name, value as HjServerFn);
    }
  }
}

export const functionNames = [...registry.keys()].sort();

// A photo or voice note may be 5 MB, which is about 6.7 MB as text.
const MAX_BODY_BYTES = 8 * 1024 * 1024;
const DEFAULT_ORIGINS = ["https://sridhar-2222.github.io"];

function allowedOrigins(): string[] {
  const extra = process.env["HJ_ALLOWED_ORIGINS"];
  if (!extra) return DEFAULT_ORIGINS;
  return extra
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function reply(status: number, body: unknown, origin: string | null): Response {
  const headers = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  if (origin) {
    headers.set("access-control-allow-origin", origin);
    headers.set("vary", "Origin");
  }
  return new Response(JSON.stringify(body), { status, headers });
}

// Used by the tests: a result must survive plain JSON exactly, or the screen would
// get something different from what the function returned.
function assertPlainJson(value: unknown, path: string): void {
  if (value === null || typeof value === "string" || typeof value === "boolean") return;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error(`Result is not plain JSON at ${path}.`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      if (item === undefined) throw new Error(`Result is not plain JSON at ${path}[${index}].`);
      assertPlainJson(item, `${path}[${index}]`);
    });
    return;
  }
  if (typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    for (const [key, item] of Object.entries(value)) {
      if (item !== undefined) assertPlainJson(item, `${path}.${key}`);
    }
    return;
  }
  throw new Error(`Result is not plain JSON at ${path}.`);
}

export async function handle(request: Request): Promise<Response> {
  const origin = request.headers.get("origin");
  // A browser page always says where it comes from. Pages on other sites are refused.
  if (origin !== null && !allowedOrigins().includes(origin)) {
    return reply(403, { ok: false, error: { message: "This site may not use the Health Jobs server." } }, null);
  }
  if (request.method === "OPTIONS") {
    const headers = new Headers({
      "access-control-allow-methods": "POST, OPTIONS",
      "access-control-allow-headers": "content-type, authorization, apikey, x-client-info",
      "access-control-max-age": "86400",
      vary: "Origin",
    });
    if (origin) headers.set("access-control-allow-origin", origin);
    return new Response(null, { status: 204, headers });
  }
  if (request.method === "GET") {
    return reply(200, { ok: true, result: { service: "hj-api", functions: registry.size } }, origin);
  }
  if (request.method !== "POST") {
    return reply(405, { ok: false, error: { message: "Use POST." } }, origin);
  }

  let payload: { fn?: unknown; data?: unknown };
  try {
    const declared = Number(request.headers.get("content-length") ?? "0");
    if (declared > MAX_BODY_BYTES) throw new Error("too large");
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) throw new Error("too large");
    payload = JSON.parse(text) as { fn?: unknown; data?: unknown };
  } catch {
    return reply(400, { ok: false, error: { message: "The request could not be read." } }, origin);
  }

  const entry = typeof payload.fn === "string" ? registry.get(payload.fn) : undefined;
  if (!entry) {
    return reply(404, { ok: false, error: { message: "Unknown request." } }, origin);
  }

  try {
    const input = payload.data === null ? undefined : payload.data;
    const data = entry.validate ? entry.validate(input) : undefined;
    const result = await entry.run({ data });
    if (process.env["HJ_STRICT_JSON"] === "1" && result !== undefined) assertPlainJson(result, "result");
    return reply(200, { ok: true, result }, origin);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Something went wrong.";
    console.error(`[hj-api] ${String(payload.fn)}: ${message}`);
    return reply(422, { ok: false, error: { message } }, origin);
  }
}
