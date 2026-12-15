// Browser side of the independent build.
// In this build every server function becomes a plain HTTPS call to the hj-api
// function. The screens call it exactly as before: fn({ data }).
const API_URL = import.meta.env["VITE_HJ_API_URL"] as string | undefined;

type CallOptions = { data?: unknown } | undefined;

export function hjCall(name: string) {
  return async (options?: CallOptions): Promise<unknown> => {
    if (!API_URL) throw new Error("The app is not connected to its server yet.");
    let response: Response;
    try {
      response = await fetch(API_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ fn: name, data: options?.data ?? null }),
      });
    } catch {
      throw new Error("Network problem. Check your internet and try again.");
    }
    const body = (await response.json().catch(() => null)) as
      | { ok: true; result?: unknown }
      | { ok: false; error?: { message?: string } }
      | null;
    if (!body || body.ok !== true) {
      const message = body && body.ok === false ? body.error?.message : undefined;
      throw new Error(message || `Request failed (${response.status}).`);
    }
    return body.result;
  };
}
