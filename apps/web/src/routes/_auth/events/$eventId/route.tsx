import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Outlet, useMatch } from "@tanstack/react-router";
import { PageBackdrop } from "@/components/page-backdrop";
import { orpc } from "@/utils/orpc";
import { AvailabilityReminder } from "./-components/availability-reminder";
import { EventBar } from "./-components/event-bar";
import { EventFrame } from "./-components/event-frame";
import { EventLoading } from "./-components/event-loading";
import { EventNotFound } from "./-components/event-not-found";
import { loadEvent } from "./-components/load-event";
import { loadOwnAvailability } from "./-components/load-own-availability";

const EventPending = () => (
  <EventFrame>
    <EventLoading />
  </EventFrame>
);

const EventLayout = () => {
  const { eventId } = Route.useParams();
  const { session } = Route.useRouteContext();
  const { data: event, isError } = useQuery(
    orpc.event.get.queryOptions({ input: { eventId } })
  );
  // The Availability tab is where the reminder points, so it stays quiet there.
  const onAvailability = useMatch({
    from: "/_auth/events/$eventId/availability/",
    shouldThrow: false,
  });
  // These pages are a narrower column, which the reminder lines up with.
  const onForm = useMatch({
    from: "/_auth/events/$eventId/form/",
    shouldThrow: false,
  });
  const onResponse = useMatch({
    from: "/_auth/events/$eventId/responses/$guestId/",
    shouldThrow: false,
  });
  const isNarrow = onForm !== undefined || onResponse !== undefined;
  const userId = session.data?.user.id ?? "";

  if (event === undefined) {
    return (
      <EventFrame>{isError ? <EventNotFound /> : <EventLoading />}</EventFrame>
    );
  }

  return (
    <>
      <PageBackdrop />
      <EventBar event={event} userId={userId} />
      {/* A column as tall as the screen, so a page's sheet can grow to fill what is left of
          it, reminder or not. */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-5 pt-6 pb-10 sm:px-8 md:pb-6">
        {onAvailability === undefined ? (
          <AvailabilityReminder
            event={event}
            isNarrow={isNarrow}
            userId={userId}
          />
        ) : null}
        <Outlet />
      </main>
    </>
  );
};

export const Route = createFileRoute("/_auth/events/$eventId")({
  // Loaded up front so the tab title can name the event; a failure shows in the page.
  loader: async (visit) => {
    const { eventId } = visit.params;

    loadOwnAvailability(visit, eventId, visit.context.session.data?.user.id);

    return await loadEvent(visit.context.queryClient, eventId);
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.name ?? "Event"} · notcal` }],
  }),
  pendingComponent: EventPending,
  component: EventLayout,
});
