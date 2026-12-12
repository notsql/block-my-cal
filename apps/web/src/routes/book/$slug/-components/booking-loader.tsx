import { Button } from "@bmc/ui/components/button";
import { ORPCError } from "@orpc/client";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { BookingNotice } from "@/components/booking/booking-notice";
import { BookingSkeleton } from "@/components/booking/booking-skeleton";
import { localTimeZone } from "@/lib/local-time-zone";
import { orpc } from "@/utils/orpc";
import { BookingContent } from "./booking-content";

const EventNotFound = () => {
  // The route's title promises a booking page; say what this one is instead.
  useEffect(() => {
    document.title = "Event not found · Block My Cal";
  }, []);

  return (
    <div className="w-full max-w-2xl">
      <BookingNotice title="We couldn't find this event">
        Check the link with whoever sent it to you.
      </BookingNotice>
    </div>
  );
};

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

  if (event.error instanceof ORPCError && event.error.code === "NOT_FOUND") {
    return <EventNotFound />;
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

  if (event.data === undefined) {
    return <BookingSkeleton />;
  }

  return <BookingContent event={event.data} localTimeZone={localTimeZone()} />;
};
