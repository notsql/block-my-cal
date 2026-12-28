import { createFileRoute } from "@tanstack/react-router";

import { BookingSkeleton } from "@/components/booking/booking-skeleton";
import { GuestFrame } from "@/components/booking/guest-frame";
import { pageMeta } from "@/lib/page-head";

import { BookingLoader } from "./-components/booking-loader";

const BookingPage = () => {
  const { slug } = Route.useParams();

  return (
    <GuestFrame>
      <BookingLoader slug={slug} />
    </GuestFrame>
  );
};

// Shown before the page itself can run, in place of the app's general skeleton.
const PendingPage = () => (
  <GuestFrame>
    <BookingSkeleton />
  </GuestFrame>
);

export const Route = createFileRoute("/book/$slug/")({
  ssr: false,
  head: () => ({
    meta: pageMeta({
      title: "Book a meeting · notcal",
      description:
        "Pick your teams and every time that suits you. No account needed.",
    }),
  }),
  pendingComponent: PendingPage,
  component: BookingPage,
});
