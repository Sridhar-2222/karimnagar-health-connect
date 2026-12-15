// Stand-in for "@tanstack/react-start" inside hj-api.
// The app declares each server function as
//   createServerFn({ method }).inputValidator(check).handler(run)
// Here that chain simply records the check and the handler, so hj-api can run the
// very same code without the TanStack/Lovable server around it.
export interface HjServerFn {
  __hj: true;
  method: string;
  validate: ((input: unknown) => unknown) | null;
  run: (context: { data: unknown }) => unknown;
}

export function createServerFn(options?: { method?: string }) {
  const method = options?.method ?? "GET";
  let validate: HjServerFn["validate"] = null;
  const builder = {
    inputValidator(check: (input: unknown) => unknown) {
      validate = check;
      return builder;
    },
    handler(run: (context: { data: any }) => unknown): HjServerFn {
      return { __hj: true, method, validate, run };
    },
  };
  return builder;
}
