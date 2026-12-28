import { MemberRole } from "@bmc/models/event-member";
import { Button } from "@bmc/ui/components/button";
import { useState } from "react";

import { Banner } from "@/components/banner";
import { BANNER_BUTTON_CLASS, BannerTone } from "@/components/banner-tones";
import { SettingsSection } from "@/components/settings-section";
import type { EventDetail } from "../../-components/event-detail";
import { DeleteEventDialog } from "./delete-event-dialog";

// Organisers only: the API refuses hosts, so they never see the button.
export const DeleteEvent = ({ event }: { event: EventDetail }) => {
  const [confirming, setConfirming] = useState(false);

  if (event.role !== MemberRole.Organiser) {
    return null;
  }

  const ask = () => {
    setConfirming(true);
  };

  return (
    <SettingsSection title="Delete event">
      <Banner
        action={
          <Button
            className={BANNER_BUTTON_CLASS[BannerTone.Destructive]}
            onClick={ask}
            type="button"
          >
            Delete event
          </Button>
        }
        title="Delete this event for everyone"
        tone={BannerTone.Destructive}
      >
        Everyone with a sent meeting still to come is told it is cancelled. This
        cannot be undone.
      </Banner>
      <DeleteEventDialog
        event={event}
        onOpenChange={setConfirming}
        open={confirming}
      />
    </SettingsSection>
  );
};
