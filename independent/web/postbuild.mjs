// Finishes the static site after "vite build --config independent/web/vite.config.ts".
// - one HTML file per screen, so a deep link (with ?wl= sign-in links too) opens
//   directly on GitHub Pages; 404.html covers anything else
// - web app manifest and push worker pointed at the site's sub-path
// - a last check that no server code or Lovable Cloud address is in the site
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const out = path.join(here, "dist/client");
const rawBase = process.env.HJ_BASE ?? "/karimnagar-health-connect/";
const base = rawBase.endsWith("/") ? rawBase : `${rawBase}/`;

const shell = path.join(out, "_shell.html");
if (!existsSync(shell)) throw new Error("dist/client/_shell.html is missing: run the vite build first");

// Screens come from the route files: jobs_.health.tsx is the screen /jobs/health.
const screens = readdirSync(path.join(root, "src/routes"))
  .filter((name) => name.endsWith(".tsx") && !name.startsWith("__"))
  .map((name) => name.replace(/\.tsx$/, "").replaceAll("_.", "/").replaceAll(".", "/"));
if (!screens.includes("index")) throw new Error("no index screen found");
for (const screen of screens) {
  const target = path.join(out, `${screen}.html`);
  mkdirSync(path.dirname(target), { recursive: true });
  copyFileSync(shell, target);
}
copyFileSync(shell, path.join(out, "404.html"));
rmSync(shell);
writeFileSync(path.join(out, ".nojekyll"), "");

// Manifest: start address, scope and icons under the sub-path.
const manifestPath = path.join(out, "manifest.webmanifest");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const underBase = (value) => (typeof value === "string" && value.startsWith("/") ? base + value.slice(1) : value);
manifest.start_url = underBase(manifest.start_url);
manifest.scope = underBase(manifest.scope);
for (const icon of manifest.icons ?? []) icon.src = underBase(icon.src);
writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

// Push worker: icons and opened pages under the sub-path.
if (base !== "/") {
  const workerPath = path.join(out, "push-sw.js");
  let worker = readFileSync(workerPath, "utf8");
  const before = worker;
  worker = worker
    .replaceAll(`"/icon-192.png"`, JSON.stringify(`${base}icon-192.png`))
    .replaceAll(`"/favicon-64.png"`, JSON.stringify(`${base}favicon-64.png`))
    .replace(
      `const targetUrl = (event.notification.data && event.notification.data.url) || "/";`,
      [
        `const rawUrl = (event.notification.data && event.notification.data.url) || "/";`,
        `  const targetUrl = rawUrl.startsWith("/") && !rawUrl.startsWith(${JSON.stringify(base)}) ? ${JSON.stringify(base)} + rawUrl.slice(1) : rawUrl;`,
      ].join("\n"),
    );
  if (worker === before || !worker.includes("rawUrl")) throw new Error("push-sw.js changed shape: update postbuild.mjs");
  writeFileSync(workerPath, worker);
}

// Last check on what will be published.
const banned = [
  /SUPABASE_SERVICE_ROLE_KEY/,
  /supabaseAdmin/,
  /sb_secret_[A-Za-z0-9_-]{12,}/,
  /eyJhbGciOi[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/,
  /outmzcqcwbykylfuaqlf/,
  /lovableproject\.com\/(?!$)/,
];
const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
const problems = [];
for (const file of walk(out)) {
  if (!/\.(js|html|css|json|webmanifest|txt)$/.test(file)) continue;
  const text = readFileSync(file, "utf8");
  for (const pattern of banned) if (pattern.test(text)) problems.push(`${path.relative(out, file)}: ${pattern}`);
}
if (problems.length > 0) throw new Error(`published site failed the content check:\n${problems.join("\n")}`);

console.log(`static site ready: ${screens.length} screens + 404.html under ${base}`);
