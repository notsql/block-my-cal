import { useNavigate } from "@tanstack/react-router";

import { useFormat } from "@/components/use-format";

import { meetingName } from "../../../-components/schedule/filter-meetings";
import { GuestActionsMenu } from "../../../-components/schedule/guest-actions-menu";
import { MeetingActionsMenu } from "../../../-components/schedule/meeting-actions-menu";
import type { ScheduleRow } from "../../../-components/schedule/schedule-rows";
import { keepView } from "../../../-components/schedule/schedule-view";

// The guest's menu from the Responses list, on their own page.
export const GuestResponseMenu = ({
  row,
  timeZone,
}: {
  row: ScheduleRow;
  // The event's.
  timeZone: string;
}) => {
  const format = useFormat();
  const navigate = useNavigate();
  const { guest, meeting } = row;

  // Replaces this page, which Back would find without its guest.
  const leave = async () => {
    await navigate({
      params: { eventId: guest.eventId },
      replace: true,
      search: keepView,
      to: "/events/$eventId/responses",
    });
  };

  if (meeting === null) {
    return (
      <GuestActionsMenu
        guest={guest}
        onRemoved={leave}
        openGuestId={guest.id}
      />
    );
  }

  return (
    <MeetingActionsMenu
      meeting={meeting}
      name={meetingName(meeting, timeZone, format)}
      openGuestId={guest.id}
    />
  );
};
