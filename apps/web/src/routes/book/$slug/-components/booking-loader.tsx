import { Button } from "@bmc/ui/components/button";
import { ORPCError } from "@orpc/client";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { BookingNotice } from "@/components/booking/booking-notice";
import { BookingSkeleton } from "@/components/booking/booking-skeleton";
import { localTimeZone } from "@/lib/local-time-zone";
import { orpc } from "@/utils/orpc";
import { BookingContent } from "./booking-content";

// Why there is no event to show, when a retry would not change it.
const EventUnavailable = ({
  children,
  tabTitle,
  title,
}: {
  children: string;
  tabTitle: string;
  title: string;
}) => {
  // The route's title promises a booking page; say what this one is instead.
  useEffect(() => {
    document.title = `${tabTitle} · notcal`;
  }, [tabTitle]);

  return (
    <div className="w-full max-w-2xl">
      <BookingNotice title={title}>{children}</BookingNotice>
    </div>
  );
};

const errorCode = (error: unknown): string | null =>
  error instanceof ORPCError ? error.code : null;

export const BookingLoader = ({ slug }: { slug: string }) => {
  // An unknown link will not turn up on a retry, and this page explains its own failure.
  const event = useQuery({
    ...orpc.event.getPublic.queryOptions({ input: { slug } }),
    retry: false,
    meta: { showsOwnError: true },
  });

  const retry = () => {
    event.refetch();
  };

  // Even if fetching it again has failed since: the guest may be filling in the form.
  if (event.data !== undefined) {
    return (
      <BookingContent event={event.data} localTimeZone={localTimeZone()} />
    );
  }

  if (errorCode(event.error) === "NOT_FOUND") {
    return (
      <EventUnavailable
        tabTitle="Event not found"
        title="We couldn't find this event"
      >
        Check the link with whoever sent it to you.
      </EventUnavailable>
    );
  }

  // The organiser shared the link before opening bookings.
  if (errorCode(event.error) === "FORBIDDEN") {
    return (
      <EventUnavailable
        tabTitle="Not published yet"
        title="This event isn't published yet"
      >
        The organiser hasn't opened bookings. Try the link again later.
      </EventUnavailable>
    );
  }

  if (event.error !== null) {
    return (
      <div className="w-full max-w-2xl">
        <BookingNotice
          action={<Button onClick={retry}>Try again</Button>}
          title="We couldn't load this event"
        >
          Check your connection and try again.
        </BookingNotice>
      </div>
    );
  }

  return <BookingSkeleton />;
};
