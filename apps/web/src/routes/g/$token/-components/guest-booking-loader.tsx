import { Button } from "@bmc/ui/components/button";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import type { PublicEvent } from "@/components/booking/booking-types";
import { isRefusal } from "@/lib/is-refusal";
import { orpc } from "@/utils/orpc";

import { GuestBookingSkeleton } from "./guest-booking-skeleton";
import type { GuestBooking } from "./guest-booking-types";
import { GuestNotice } from "./guest-notice";

// The server refuses a link that opens nothing as unauthorised.
const isBadLink = (error: unknown): boolean =>
  isRefusal(error, "UNAUTHORIZED") || isRefusal(error, "NOT_FOUND");

// A guest's booking and its event, which arrive together, or why there is none. A link that is
// not valid now will not become valid on a retry, and this page explains its own failures.
export const GuestBookingLoader = ({
  children,
  token,
}: {
  children: (booking: GuestBooking, event: PublicEvent) => ReactNode;
  token: string;
}) => {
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
  if (booking.data !== undefined) {
    if (booking.data.event === null) {
      return (
        <GuestNotice title="This event is no longer running">
          Reply to any of our emails to reach the organiser.
        </GuestNotice>
      );
    }

    return children(booking.data, booking.data.event);
  }

  if (isBadLink(booking.error)) {
    return (
      <GuestNotice title="This link doesn't work">
        Use the newest link we emailed you: we replace it each time your meeting
        changes.
      </GuestNotice>
    );
  }

  if (booking.error !== null) {
    return (
      <GuestNotice
        action={<Button onClick={retry}>Try again</Button>}
        title="We couldn't load your booking"
      >
        Check your connection and try again.
      </GuestNotice>
    );
  }

  return <GuestBookingSkeleton />;
};
