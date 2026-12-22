import { MeetingFormat } from "@bmc/models/meeting";
import type { EventVideo } from "@bmc/models/video";
import { VideoProvider } from "@bmc/models/video";

// Where everyone joins a meeting. A link a calendar made for it stays, even if the event has
// since moved to another kind of call; otherwise it is the organiser's own, if they gave one.
export const joinUrlOf = (
  event: EventVideo,
  meeting: { format: MeetingFormat; meetUrl: string | null }
): string | null => {
  if (meeting.meetUrl !== null) {
    return meeting.meetUrl;
  }

  if (
    event.video !== VideoProvider.Custom ||
    meeting.format !== MeetingFormat.Online
  ) {
    return null;
  }

  return event.videoUrl;
};
