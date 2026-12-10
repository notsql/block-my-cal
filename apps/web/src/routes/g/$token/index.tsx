import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { BookingNotice } from "@/components/booking/booking-notice";
import { GuestFrame } from "@/components/booking/guest-frame";
import { localTimeZone } from "@/lib/local-time-zone";
import { orpc } from "@/utils/orpc";

import { GuestBookingView } from "./-components/guest-booking-view";

// A guest's own booking, reached through the link we email them. No sign-in.
const GuestBookingPage = () => {
  const { token } = Route.useParams();
  // A link that is not valid now will not become valid on a retry.
  const booking = useQuery({
    ...orpc.guestBooking.getMine.queryOptions({ input: { token } }),
    retry: false,
  });
  const slug = booking.data?.publicSlug ?? "";
  const event = useQuery({
    ...orpc.event.getPublic.queryOptions({ input: { slug } }),
    enabled: slug !== "",
    retry: false,
  });

  const content = () => {
    if (booking.isError) {
      return (
        <div className="w-full max-w-2xl">
          <BookingNotice title="This link doesn't work">
            Use the newest link we emailed you: we replace it each time your
            meeting changes.
          </BookingNotice>
        </div>
      );
    }

    if (event.isError) {
      return (
        <div className="w-full max-w-2xl">
          <BookingNotice title="This event is no longer running">
            Reply to any of our emails to reach the organiser.
          </BookingNotice>
        </div>
      );
    }

    if (booking.data === undefined || event.data === undefined) {
      return <Skeleton className="h-96 w-full max-w-2xl rounded-xl" />;
    }

    return (
      <GuestBookingView
        booking={booking.data}
        event={event.data}
        localTimeZone={localTimeZone()}
        token={token}
      />
    );
  };

  return <GuestFrame>{content()}</GuestFrame>;
};

export const Route = createFileRoute("/g/$token/")({
  ssr: false,
  head: () => ({ meta: [{ title: "Your booking · Block My Cal" }] }),
  component: GuestBookingPage,
});
