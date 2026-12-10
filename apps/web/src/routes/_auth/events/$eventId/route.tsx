import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Outlet } from "@tanstack/react-router";

import { orpc } from "@/utils/orpc";

import { EventHeader } from "./-components/event-header";
import { EventLoading } from "./-components/event-loading";
import { EventNotFound } from "./-components/event-not-found";
import { EventTabs } from "./-components/event-tabs";

const EventLayout = () => {
  const { eventId } = Route.useParams();
  const { data: event, isError } = useQuery(
    orpc.event.get.queryOptions({ input: { eventId } })
  );

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-5 pt-6 pb-10 sm:px-8 sm:pt-10">
      {isError ? <EventNotFound /> : null}
      {!isError && event === undefined ? <EventLoading /> : null}
      {event === undefined ? null : (
        <>
          <EventHeader event={event} />
          <EventTabs eventId={eventId} />
          <Outlet />
        </>
      )}
    </main>
  );
};

export const Route = createFileRoute("/_auth/events/$eventId")({
  // Loaded up front so the tab title can name the event; a failure shows in the page.
  loader: async ({ context, params }) =>
    await context.queryClient
      .ensureQueryData(
        orpc.event.get.queryOptions({ input: { eventId: params.eventId } })
      )
      .catch(() => null),
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.name ?? "Event"} · Block My Cal` }],
  }),
  component: EventLayout,
});
