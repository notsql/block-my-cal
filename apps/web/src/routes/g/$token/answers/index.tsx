import { createFileRoute } from "@tanstack/react-router";

import { GuestFrame } from "@/components/booking/guest-frame";

import { GuestBookingLoader } from "../-components/guest-booking-loader";
import { GuestBookingSkeleton } from "../-components/guest-booking-skeleton";
import { GuestAnswersView } from "./-components/guest-answers-view";

// What a guest answered, apart from their booking so that the browser's Back returns to it.
const GuestAnswersPage = () => {
  const { token } = Route.useParams();

  return (
    <GuestFrame>
      <GuestBookingLoader token={token}>
        {(booking, event) => (
          <GuestAnswersView booking={booking} event={event} token={token} />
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

export const Route = createFileRoute("/g/$token/answers/")({
  ssr: false,
  head: () => ({ meta: [{ title: "Your answers · notcal" }] }),
  pendingComponent: PendingPage,
  component: GuestAnswersPage,
});
