import { MeetingFormat } from "@bmc/models/meeting";
import { MapPinIcon, VideoIcon } from "lucide-react";

import type { Meeting } from "./meeting-types";

export const MeetingPlace = ({
  format,
  room,
}: Pick<Meeting, "format" | "room">) => {
  if (format === MeetingFormat.Online) {
    return (
      <span className="flex items-center gap-1.5">
        <VideoIcon aria-hidden="true" className="size-3.5" />
        Online
      </span>
    );
  }

  return (
    <span className="flex items-center gap-1.5">
      <MapPinIcon aria-hidden="true" className="size-3.5" />
      {room?.name ?? "No room"}
    </span>
  );
};
