// Entry file of the Supabase Edge Function "hj-api" (deployed with JWT verification off:
// the app's own functions do the member checks, exactly as they do on Lovable).
// The code it runs is the bundle committed in this repository, pinned to one exact commit,
// so what runs is what the tests on GitHub checked. Change the commit id to release a new version.
import { handle } from "https://raw.githubusercontent.com/Sridhar-2222/karimnagar-health-connect/41eba455f4f2e4fb8066a2a730287f283d93d3e6/independent/api/bundle/hj-api.js";

Deno.serve(handle);
