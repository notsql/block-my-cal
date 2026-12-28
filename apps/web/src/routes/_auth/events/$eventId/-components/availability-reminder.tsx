import { buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { Link } from "@tanstack/react-router";

import { Banner } from "@/components/banner";
import { BANNER_BUTTON_CLASS, BannerTone } from "@/components/banner-tones";

import type { EventDetail } from "./event-detail";
import { useAvailabilityUnset } from "./use-availability-unset";

// Guests can book any member, organisers included, but one who has not marked any time free is never offered.
export const AvailabilityReminder = ({
  event,
  isNarrow = false,
  userId,
}: {
  event: EventDetail;
  // Over a page in the form's narrower column.
  isNarrow?: boolean;
  userId: string;
}) => {
  const isUnset = useAvailabilityUnset(event, userId);

  if (!isUnset) {
    return null;
  }

  return (
    // A standing reminder, not an interruption, so screen readers hear it politely.
    <Banner
      action={
        <Link
          className={cn(
            buttonVariants(),
            BANNER_BUTTON_CLASS[BannerTone.Warning]
          )}
          params={{ eventId: event.id }}
          to="/events/$eventId/availability"
        >
          Set availability
        </Link>
      }
      // On a phone it runs edge to edge, right under the event bar.
      className={cn(
        "mb-6 max-md:-mx-5 max-md:-mt-6 max-md:w-auto max-md:rounded-none max-md:border-x-0 max-md:border-t-0 max-md:px-5 sm:max-md:-mx-8 sm:max-md:px-8",
        isNarrow && "md:mx-auto md:max-w-2xl"
      )}
      role="status"
      title="Set your availability"
      tone={BannerTone.Warning}
    >
      Guests can't book time with you until you mark when you're free.
    </Banner>
  );
};
