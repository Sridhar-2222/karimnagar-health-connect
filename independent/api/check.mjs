// Safety check for hj-api (review condition 2). Fails the build if the server code
// could reach anything in the Supabase project other than schema "hj" and
// "hj-" storage buckets, or if any Lovable Cloud piece is left in the bundle.
//   node independent/api/check.mjs
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const problems = [];

// 1. The app's server code: no other schema, only known buckets, only known outside addresses.
const ALLOWED_BUCKETS = new Set(["chat-media"]); // becomes "hj-chat-media" in hj-api
const ALLOWED_ADDRESSES = [
  /^https:\/\/fsftbvchnifshndssowe\.supabase\.co\/rest\/v1\/rpc\/hj_claim_(login|link)$/, // WhatsApp sign-in check on the bot
];
const libDir = path.join(root, "src/lib");
for (const name of readdirSync(libDir)) {
  if (!/\.(server|functions)\.ts$/.test(name)) continue;
  const text = readFileSync(path.join(libDir, name), "utf8");
  if (/\.schema\s*\(/.test(text)) problems.push(`${name}: uses .schema(); hj-api must stay in schema hj`);
  for (const match of text.matchAll(/\.from\(\s*["'`]([^"'`]+)["'`]\s*\)\s*\.(upload|createSignedUrls?|remove|download|list)\b/g)) {
    if (!ALLOWED_BUCKETS.has(match[1])) problems.push(`${name}: storage bucket "${match[1]}" is not on the list`);
  }
  for (const match of text.matchAll(/https?:\/\/[A-Za-z0-9.-]+[^\s"'`]*/g)) {
    if (!ALLOWED_ADDRESSES.some((pattern) => pattern.test(match[0]))) {
      problems.push(`${name}: outside address that is not on the list: ${match[0]}`);
    }
  }
}

// 2. The bundle: built with the independent client, nothing from Lovable Cloud.
const bundle = readFileSync(path.join(here, "bundle/hj-api.js"), "utf8");
if (!bundle.includes('HJ_SCHEMA = "hj";') || !bundle.includes("db: { schema: HJ_SCHEMA }")) {
  problems.push("bundle: the database client is not fixed to schema hj");
}
if (!bundle.includes("hj-api may only use schema hj.")) problems.push("bundle: the schema lock is missing");
for (const banned of ["Connect Supabase in Lovable Cloud", "outmzcqcwbykylfuaqlf", "lovable.dev", "lovable.app", "LOVABLE_"]) {
  if (bundle.includes(banned)) problems.push(`bundle: contains "${banned}"`);
}
if (/sb_secret_[A-Za-z0-9_-]{12,}|eyJhbGciOi[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/.test(bundle)) {
  problems.push("bundle: contains something that looks like a secret key");
}

if (problems.length > 0) {
  console.error(`hj-api safety check failed:\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
console.log("hj-api safety check passed: schema hj only, hj- buckets only, no Lovable Cloud piece, no secret.");
