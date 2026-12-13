import { createFileRoute, redirect } from "@tanstack/react-router";

// Bharose Health Jobs: /jobs/health is the Healthcare desk's own link. Today Healthcare is the only
// sector, so it opens the existing /jobs page and keeps ?role= so old and new links behave the same.
export const Route = createFileRoute("/jobs_/health")({
  validateSearch: (search: Record<string, unknown>): { role?: string } => {
    const role =
      typeof search["role"] === "string" && search["role"].trim()
        ? search["role"].trim()
        : undefined;
    return role ? { role } : {};
  },
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/jobs", search, replace: true });
  },
});
