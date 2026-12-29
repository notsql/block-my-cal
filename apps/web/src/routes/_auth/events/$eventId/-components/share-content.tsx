import type { EventDetail } from "./event-detail";
import { ShareAllowedEmails } from "./share-allowed-emails";
import { ShareClosingDate } from "./share-closing-date";
import { ShareOverview } from "./share-overview";
import { ShareView } from "./share-views";
import type { StatusAction } from "./use-status-action";

// The view that the Share dialog is on.
export const ShareContent = ({
  event,
  isOpen,
  leftView,
  onBack,
  onOpenView,
  status,
  view,
}: {
  event: EventDetail;
  isOpen: boolean;
  leftView: ShareView | null;
  onBack: () => void;
  onOpenView: (view: ShareView) => void;
  status: StatusAction;
  view: ShareView;
}) => {
  const detail = { event, isOpen, onBack };

  if (view === ShareView.ClosingDate) {
    return <ShareClosingDate {...detail} />;
  }

  if (view === ShareView.AllowedEmails) {
    return <ShareAllowedEmails {...detail} />;
  }

  return (
    <ShareOverview
      event={event}
      leftView={leftView}
      onOpenView={onOpenView}
      status={status}
    />
  );
};
