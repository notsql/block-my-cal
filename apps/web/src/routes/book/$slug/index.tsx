import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { BookingNotice } from "@/components/booking/booking-notice";
import { GuestFrame } from "@/components/booking/guest-frame";
import { localTimeZone } from "@/lib/local-time-zone";
import { orpc } from "@/utils/orpc";
import { BookingContent } from "./-components/booking-content";

const BookingPage = () => {
  const { slug } = Route.useParams();
  // An unknown link will not turn up on a retry.
  const event = useQuery({
    ...orpc.event.getPublic.queryOptions({ input: { slug } }),
    retry: false,
  });

  const content = () => {
    if (event.isError) {
      return (
        <div className="w-full max-w-2xl">
          <BookingNotice title="We couldn't find this event">
            Check the link with whoever sent it to you.
          </BookingNotice>
        </div>
      );
    }

    if (event.data === undefined) {
      return <Skeleton className="h-96 w-full max-w-2xl rounded-xl" />;
    }

    return (
      <BookingContent event={event.data} localTimeZone={localTimeZone()} />
    );
  };

  return <GuestFrame>{content()}</GuestFrame>;
};

export const Route = createFileRoute("/book/$slug/")({
  ssr: false,
  head: () => ({ meta: [{ title: "Book a meeting · Block My Cal" }] }),
  component: BookingPage,
});
