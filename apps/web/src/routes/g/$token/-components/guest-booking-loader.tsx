import { Button } from "@bmc/ui/components/button";
import { ORPCError } from "@orpc/client";
import { useQuery } from "@tanstack/react-query";

import { BookingNotice } from "@/components/booking/booking-notice";
import { BookingSkeleton } from "@/components/booking/booking-skeleton";
import { localTimeZone } from "@/lib/local-time-zone";
import { orpc } from "@/utils/orpc";

import { GuestBookingView } from "./guest-booking-view";

const isNotFound = (error: unknown): boolean =>
  error instanceof ORPCError && error.code === "NOT_FOUND";

// A guest's booking and its event, which arrive together. A link that is not valid now
// will not become valid on a retry, and this page explains its own failures.
export const GuestBookingLoader = ({ token }: { token: string }) => {
  const booking = useQuery({
    ...orpc.guestBooking.getMine.queryOptions({ input: { token } }),
    retry: false,
    meta: { showsOwnError: true },
  });

  const retry = () => {
    booking.refetch();
  };

  // Once it has loaded, a refetch that fails changes nothing: the guest may be part way through
  // changing their answers.
  if (booking.data === undefined && isNotFound(booking.error)) {
    return (
      <div className="w-full max-w-2xl">
        <BookingNotice title="This link doesn't work">
          Use the newest link we emailed you: we replace it each time your
          meeting changes.
        </BookingNotice>
      </div>
    );
  }

  if (booking.data?.event === null) {
    return (
      <div className="w-full max-w-2xl">
        <BookingNotice title="This event is no longer running">
          Reply to any of our emails to reach the organiser.
        </BookingNotice>
      </div>
    );
  }

  if (booking.data === undefined && booking.error !== null) {
    return (
      <div className="w-full max-w-2xl">
        <BookingNotice
          action={<Button onClick={retry}>Try again</Button>}
          title="We couldn't load your booking"
        >
          Check your connection and try again.
        </BookingNotice>
      </div>
    );
  }

  if (booking.data === undefined) {
    return <BookingSkeleton />;
  }

  return (
    <GuestBookingView
      booking={booking.data}
      event={booking.data.event}
      localTimeZone={localTimeZone()}
      token={token}
    />
  );
};
