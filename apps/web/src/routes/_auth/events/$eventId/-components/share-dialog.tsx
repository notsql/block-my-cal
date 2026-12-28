import { Button } from "@bmc/ui/components/button";
import { DialogTrigger } from "@bmc/ui/components/dialog";
import { Share2Icon } from "lucide-react";
import { useState } from "react";

import { ResponsiveDialog } from "@/components/responsive-dialog";
import { ResponsiveDialogContent } from "@/components/responsive-dialog-content";

import type { EventDetail } from "./event-detail";
import { ShareAllowedEmails } from "./share-allowed-emails";
import { ShareClosingDate } from "./share-closing-date";
import { ShareOverview } from "./share-overview";
import { ShareView } from "./share-views";
import { useStatusAction } from "./use-status-action";

// The booking link and whether it takes bookings, in one place.
export const ShareDialog = ({ event }: { event: EventDetail }) => {
  const status = useStatusAction(event);
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<ShareView>(ShareView.Overview);
  const [leftView, setLeftView] = useState<ShareView | null>(null);

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);

    // Not as it closes, or the overview would flash while the dialog fades out.
    if (open) {
      setView(ShareView.Overview);
      setLeftView(null);
    }
  };
  const goBack = () => {
    setLeftView(view);
    setView(ShareView.Overview);
  };
  const detail = { event, isOpen, onBack: goBack };

  return (
    <ResponsiveDialog onOpenChange={handleOpenChange} open={isOpen}>
      {/* A phone keeps only the icon, leaving the bar's width to the event's name. */}
      <DialogTrigger
        aria-label="Share"
        render={<Button className="max-sm:size-9 max-sm:px-0" />}
      >
        <Share2Icon aria-hidden="true" />
        <span className="max-sm:hidden">Share</span>
      </DialogTrigger>
      <ResponsiveDialogContent>
        {view === ShareView.Overview ? (
          <ShareOverview
            event={event}
            leftView={leftView}
            onOpenView={setView}
            status={status}
          />
        ) : null}
        {view === ShareView.ClosingDate ? (
          <ShareClosingDate {...detail} />
        ) : null}
        {view === ShareView.AllowedEmails ? (
          <ShareAllowedEmails {...detail} />
        ) : null}
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
};
