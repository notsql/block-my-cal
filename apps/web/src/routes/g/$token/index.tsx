import { createFileRoute } from "@tanstack/react-router";

import { BookingSkeleton } from "@/components/booking/booking-skeleton";
import { GuestFrame } from "@/components/booking/guest-frame";

import { GuestBookingLoader } from "./-components/guest-booking-loader";

// A guest's own booking, reached through the link we email them. No sign-in.
const GuestBookingPage = () => {
  const { token } = Route.useParams();

  return (
    <GuestFrame>
      <GuestBookingLoader token={token} />
    </GuestFrame>
  );
};

// Shown before the page itself can run, in place of the app's bare spinner.
const PendingPage = () => (
  <GuestFrame>
    <BookingSkeleton />
  </GuestFrame>
);

export const Route = createFileRoute("/g/$token/")({
  ssr: false,
  head: () => ({ meta: [{ title: "Your booking · Block My Cal" }] }),
  pendingComponent: PendingPage,
  component: GuestBookingPage,
});
