import { createFileRoute } from "@tanstack/react-router";

import { serveLlms } from "@/lib/source";

export const Route = createFileRoute("/llms-full.txt")({
  server: {
    handlers: {
      GET: async ({ request }) => serveLlms(request),
    },
  },
});
