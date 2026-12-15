// Builds independent/api/bundle/hj-api.js: one plain JavaScript file with the app's
// server functions, ready for a Supabase Edge Function (Deno).
//   node independent/api/build.mjs
// The file is committed, and CI rebuilds it and fails if it differs.
import { build } from "esbuild";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");

const independentModules = {
  name: "hj-independent-modules",
  setup(api) {
    api.onResolve({ filter: /^@tanstack\/react-start$/ }, () => ({ path: path.join(here, "shim-start.ts") }));
    api.onResolve({ filter: /^@\/integrations\/supabase\/client\.server$/ }, () => ({
      path: path.join(here, "client.server.ts"),
    }));
    api.onResolve({ filter: /^@\// }, (args) =>
      api.resolve(`./${args.path.slice(2)}`, { resolveDir: path.join(root, "src"), kind: args.kind }),
    );
  },
};

await build({
  absWorkingDir: root,
  entryPoints: [path.join(here, "entry.ts")],
  outfile: path.join(here, "bundle/hj-api.js"),
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  legalComments: "none",
  plugins: [independentModules],
  banner: {
    js: [
      "// Built by independent/api/build.mjs. Do not edit by hand.",
      "// Settings come from the Edge Function's secrets (Deno) or the test's environment.",
      'const process = { env: typeof Deno !== "undefined" ? new Proxy({}, { get: (_t, name) => (typeof name === "string" ? Deno.env.get(name) : undefined) }) : globalThis.process.env };',
    ].join("\n"),
  },
  logLevel: "warning",
});
