// Independent build of Bharose Health Jobs: a static site that needs no Lovable
// service to build, host or run. Run from the repository root:
//   bunx vite build --config independent/web/vite.config.ts
//   node independent/web/postbuild.mjs
// The Lovable build (vite.config.ts in the root) is not changed by this file.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const clientModule = path.resolve(here, "hj-client.ts").replaceAll("\\", "/");

// Where the site is served from. A project site on GitHub Pages lives under
// "/<repository>/"; a site on its own domain uses "/".
const rawBase = process.env["HJ_BASE"] ?? "/karimnagar-health-connect/";
const base = rawBase.endsWith("/") ? rawBase : `${rawBase}/`;
const baseNoSlash = base.replace(/\/$/, "");
const apiUrl =
  process.env["VITE_HJ_API_URL"] ?? "https://fsftbvchnifshndssowe.supabase.co/functions/v1/hj-api";

const FUNCTION_FILE = /\/src\/lib\/[a-z0-9-]+\.functions\.ts$/;
const EXPORTED_FN = /^export const (\w+) = createServerFn\b/gm;

export function serverFunctionNames(source: string): string[] {
  return [...source.matchAll(EXPORTED_FN)].map((match) => match[1] as string);
}

// Browser bundle only: replace each *.functions.ts module with thin callers.
// The server code (and anything it imports) never reaches the browser.
function functionStubs(): Plugin {
  return {
    name: "hj-function-stubs",
    enforce: "pre",
    load(id) {
      const file = id.split("?")[0]?.replaceAll("\\", "/") ?? "";
      if (!FUNCTION_FILE.test(file)) return null;
      if (this.environment.name !== "client") return null;
      const source = readFileSync(file, "utf8");
      const names = serverFunctionNames(source);
      const otherExports = source
        .split("\n")
        .filter((line) => /^export\s/.test(line) && !/^export const \w+ = createServerFn\b/.test(line))
        .filter((line) => !/^export (type|interface)\s/.test(line));
      if (names.length === 0 || otherExports.length > 0) {
        this.error(
          `${path.relative(root, file)}: expected only "export const x = createServerFn" exports; update independent/web/vite.config.ts.`,
        );
      }
      const lines = [`import { hjCall } from ${JSON.stringify(clientModule)};`];
      for (const name of names) lines.push(`export const ${name} = hjCall(${JSON.stringify(name)});`);
      return { code: lines.join("\n"), map: null };
    },
  };
}

// The screens were written for a site at "/". When the site lives under a
// sub-path, point the few hard-coded site addresses at that sub-path.
function basePaths(): Plugin {
  const publicFiles = readdirSync(path.join(root, "public"));
  return {
    name: "hj-base-paths",
    enforce: "pre",
    transform(code, id) {
      if (base === "/") return null;
      const file = id.split("?")[0]?.replaceAll("\\", "/") ?? "";
      if (!file.includes("/src/") || !/\.(ts|tsx)$/.test(file)) return null;
      let next = code;
      for (const name of publicFiles) {
        next = next.replaceAll(`"/${name}"`, JSON.stringify(`${base}${name}`));
      }
      next = next.replaceAll(`scope: "/push/"`, `scope: ${JSON.stringify(`${base}push/`)}`);
      next = next.replaceAll(`href="/"`, `href=${JSON.stringify(base)}`);
      if (file.endsWith("/src/routes/welcome.tsx")) {
        next = next.replaceAll(
          "window.location.origin",
          `(window.location.origin + ${JSON.stringify(baseNoSlash)})`,
        );
      }
      return next === code ? null : { code: next, map: null };
    },
  };
}

// The Lovable build attaches a Lovable Cloud sign-in token to server calls
// (src/start.ts). This build has no server calls of that kind, so it starts plain
// and the browser bundle carries no Lovable Cloud address.
function independentStart(): Plugin {
  return {
    name: "hj-independent-start",
    enforce: "pre",
    load(id) {
      const file = id.split("?")[0]?.replaceAll("\\", "/") ?? "";
      if (!file.endsWith("/src/start.ts")) return null;
      return {
        code: [
          `import { createStart } from "@tanstack/react-start";`,
          `export const startInstance = createStart(() => ({}));`,
        ].join("\n"),
        map: null,
      };
    },
  };
}

export default defineConfig({
  root,
  base,
  // The root .env holds the Lovable Cloud address; this build must not carry it.
  envDir: here,
  define: {
    "import.meta.env.VITE_HJ_API_URL": JSON.stringify(apiUrl),
  },
  build: { outDir: path.join(root, "independent/web/dist") },
  plugins: [
    functionStubs(),
    independentStart(),
    basePaths(),
    tsConfigPaths({ projects: [path.join(root, "tsconfig.json")] }),
    tailwindcss(),
    tanstackStart({ spa: { enabled: true } }),
    viteReact(),
  ],
});
