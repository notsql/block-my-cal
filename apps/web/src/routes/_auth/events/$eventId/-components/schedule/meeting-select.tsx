import { MeetingStatus } from "@bmc/models/meeting";
import { Checkbox } from "@bmc/ui/components/checkbox";

import type { Meeting } from "./meeting-types";

// Keeps every row's text in line, whether or not it can be picked.
export const MeetingSelect = ({
  meeting,
  name,
  onSelectedChange,
  selected,
}: {
  meeting: Meeting;
  name: string;
  onSelectedChange: (meetingId: string, selected: boolean) => void;
  selected: boolean;
}) => {
  const handleChange = (checked: boolean) => {
    onSelectedChange(meeting.id, checked);
  };

  if (meeting.status !== MeetingStatus.Draft) {
    return <span aria-hidden="true" className="size-4 shrink-0" />;
  }

  return (
    <Checkbox
      aria-label={`Select meeting, ${name}`}
      checked={selected}
      className="mt-0.5 data-disabled:cursor-not-allowed data-disabled:opacity-50"
      disabled={meeting.needsAttention}
      onCheckedChange={handleChange}
    />
  );
};
