import { createFileRoute } from "@tanstack/react-router";

import { BookingSkeleton } from "@/components/booking/booking-skeleton";
import { GuestFrame } from "@/components/booking/guest-frame";

import { BookingLoader } from "./-components/booking-loader";

const BookingPage = () => {
  const { slug } = Route.useParams();

  return (
    <GuestFrame>
      <BookingLoader slug={slug} />
    </GuestFrame>
  );
};

// Shown before the page itself can run, in place of the app's bare spinner.
const PendingPage = () => (
  <GuestFrame>
    <BookingSkeleton />
  </GuestFrame>
);

export const Route = createFileRoute("/book/$slug/")({
  ssr: false,
  head: () => ({ meta: [{ title: "Book a meeting · Block My Cal" }] }),
  pendingComponent: PendingPage,
  component: BookingPage,
});
