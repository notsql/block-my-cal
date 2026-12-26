import { createFileRoute } from "@tanstack/react-router";

import { buildDocsData } from "@/lib/docs-data";

export const Route = createFileRoute("/api/docs")({
  server: {
    handlers: {
      GET: async () => Response.json(await buildDocsData()),
    },
  },
});
