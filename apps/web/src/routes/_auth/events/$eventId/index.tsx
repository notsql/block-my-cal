import { createFileRoute, redirect } from "@tanstack/react-router";

// An event opens on its form.
export const Route = createFileRoute("/_auth/events/$eventId/")({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: "/events/$eventId/form",
      params: { eventId: params.eventId },
      replace: true,
    });
  },
});
