import { createFileRoute } from "@tanstack/react-router";

import { GuestFrame } from "@/components/booking/guest-frame";
import { localTimeZone } from "@/lib/local-time-zone";

import { GuestBookingLoader } from "./-components/guest-booking-loader";
import { GuestBookingSkeleton } from "./-components/guest-booking-skeleton";
import { GuestBookingView } from "./-components/guest-booking-view";

// A guest's own booking, reached through the link we email them. No sign-in.
const GuestBookingPage = () => {
  const { token } = Route.useParams();

  return (
    <GuestFrame>
      <GuestBookingLoader token={token}>
        {(booking, event) => (
          <GuestBookingView
            booking={booking}
            event={event}
            localTimeZone={localTimeZone()}
            token={token}
          />
        )}
      </GuestBookingLoader>
    </GuestFrame>
  );
};

// Shown before the page itself can run, in place of the app's general skeleton.
const PendingPage = () => (
  <GuestFrame>
    <GuestBookingSkeleton />
  </GuestFrame>
);

export const Route = createFileRoute("/g/$token/")({
  ssr: false,
  head: () => ({ meta: [{ title: "Your booking · notcal" }] }),
  pendingComponent: PendingPage,
  component: GuestBookingPage,
});
