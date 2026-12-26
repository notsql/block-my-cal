import { createFileRoute } from "@tanstack/react-router";

import { NotFound } from "@/components/not-found";

// Prerendered to `404.html`, which Cloudflare serves for any missing path.
export const Route = createFileRoute("/404")({
  component: NotFound,
});
