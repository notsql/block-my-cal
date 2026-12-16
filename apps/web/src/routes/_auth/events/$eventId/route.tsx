import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Outlet, useMatch } from "@tanstack/react-router";
import { AppHeader } from "@/components/app-header";
import { orpc } from "@/utils/orpc";

import { AvailabilityReminder } from "./-components/availability-reminder";
import { EventBar } from "./-components/event-bar";
import { EventLoading } from "./-components/event-loading";
import { EventNotFound } from "./-components/event-not-found";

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
  const userId = session.data?.user.id ?? "";

  if (event === undefined) {
    return (
      <>
        <AppHeader />
        <main className="mx-auto w-full max-w-5xl px-5 pt-6 pb-10 sm:px-8">
          {isError ? <EventNotFound /> : <EventLoading />}
        </main>
      </>
    );
  }

  return (
    <>
      <EventBar event={event} userId={userId} />
      <main className="mx-auto w-full max-w-5xl px-5 pt-6 pb-10 sm:px-8">
        {onAvailability === undefined ? (
          <AvailabilityReminder event={event} userId={userId} />
        ) : null}
        <Outlet />
      </main>
    </>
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
