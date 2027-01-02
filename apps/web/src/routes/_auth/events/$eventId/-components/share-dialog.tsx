import { Button } from "@bmc/ui/components/button";
import { DialogTrigger } from "@bmc/ui/components/dialog";
import { Share2Icon } from "lucide-react";
import { useEffect, useState } from "react";

import { LoadedPart } from "@/components/loaded-part";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { ResponsiveDialogContent } from "@/components/responsive-dialog-content";

import { SlideFrom } from "@/components/slide-from";
import { StepSlide } from "@/components/step-slide";

import type { EventDetail } from "./event-detail";
import { shareContentCode } from "./load-share-content";
import { ShareView } from "./share-views";
import { useStatusAction } from "./use-status-action";

// The overview lies before the views it opens.
const slideFrom = (
  view: ShareView,
  leftView: ShareView | null
): SlideFrom | undefined => {
  if (view !== ShareView.Overview) {
    return SlideFrom.End;
  }

  return leftView === null ? undefined : SlideFrom.Start;
};

// The booking link and whether it takes bookings, in one place.
export const ShareDialog = ({ event }: { event: EventDetail }) => {
  const status = useStatusAction(event);
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<ShareView>(ShareView.Overview);
  const [leftView, setLeftView] = useState<ShareView | null>(null);

  // Normally there before anyone opens the dialog.
  useEffect(() => {
    shareContentCode.load();
  }, []);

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
        <LoadedPart
          code={shareContentCode}
          skeletonClass="h-80 w-full"
          title="Share"
        >
          {(ShareContent) => (
            <StepSlide
              className="grid grid-cols-1 gap-6"
              from={slideFrom(view, leftView)}
              key={view}
            >
              <ShareContent
                event={event}
                isOpen={isOpen}
                leftView={leftView}
                onBack={goBack}
                onOpenView={setView}
                status={status}
                view={view}
              />
            </StepSlide>
          )}
        </LoadedPart>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
};
