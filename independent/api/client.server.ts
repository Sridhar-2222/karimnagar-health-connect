// hj-api's only database client. It stands in for
// src/integrations/supabase/client.server.ts (the Lovable Cloud client).
//
// Safety rule (review condition 2): this client can reach nothing but
//   - tables and functions in schema "hj"
//   - storage buckets whose name starts with "hj-"
// in the Supabase project it runs in. The rest of that project is out of reach.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const HJ_SCHEMA = "hj";
export const HJ_BUCKET_PREFIX = "hj-";

function readEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`hj-api is missing ${name}.`);
  return value;
}

// New-style Supabase keys are not bearer tokens; send them as "apikey" only.
function keyAwareFetch(key: string): typeof fetch {
  const opaque = key.startsWith("sb_secret_") || key.startsWith("sb_publishable_");
  return (input, init) => {
    const headers = new Headers(input instanceof Request ? input.headers : undefined);
    if (init?.headers) new Headers(init.headers).forEach((value, name) => headers.set(name, value));
    if (opaque && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
    headers.set("apikey", key);
    return fetch(input, { ...init, headers });
  };
}

let client: SupabaseClient<any, any, any> | undefined;

function getClient() {
  if (!client) {
    const key = readEnv("SUPABASE_SERVICE_ROLE_KEY");
    client = createClient(readEnv("SUPABASE_URL"), key, {
      db: { schema: HJ_SCHEMA },
      global: { fetch: keyAwareFetch(key) },
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

export const supabaseAdmin: any = new Proxy(
  {},
  {
    get(_target, prop) {
      const real = getClient() as any;
      if (prop === "schema") {
        return () => {
          throw new Error("hj-api may only use schema hj.");
        };
      }
      if (prop === "storage") {
        return { from: (bucket: string) => real.storage.from(`${HJ_BUCKET_PREFIX}${bucket}`) };
      }
      if (prop === "from" || prop === "rpc") return real[prop].bind(real);
      throw new Error(`hj-api does not use supabase.${String(prop)}.`);
    },
  },
);
