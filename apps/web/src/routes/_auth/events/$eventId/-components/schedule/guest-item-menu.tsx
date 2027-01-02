import { GuestActionsMenu } from "./guest-actions-menu";
import { MeetingActionsMenu } from "./meeting-actions-menu";
import type { ScheduleRow as Row } from "./schedule-rows";

// A phone row's menu: its meeting's, or the guest's own while they have none.
export const GuestItemMenu = ({
  name,
  onSelect,
  row,
}: {
  // The meeting's name; null when there is none.
  name: string | null;
  onSelect: (guestId: string) => void;
  row: Row;
}) => {
  const { guest, meeting } = row;

  const select = () => {
    onSelect(guest.id);
  };

  if (meeting === null || name === null) {
    return <GuestActionsMenu guest={guest} onSelect={select} />;
  }

  return (
    <MeetingActionsMenu
      guestId={guest.id}
      meeting={meeting}
      name={name}
      onSelect={select}
    />
  );
};
