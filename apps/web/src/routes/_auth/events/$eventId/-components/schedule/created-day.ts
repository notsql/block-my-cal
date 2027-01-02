import type { Format } from "@/lib/format";
import { toZonedClockTime } from "@/lib/zoned-clock-time";

import type { Guest } from "./guest-types";

// "09/01/2027" in the event's zone. Null from an API from before guests had their created date.
export const createdDay = (
  guest: Guest,
  timeZone: string,
  { formatDate }: Format
): string | null => {
  const createdAt = guest.createdAt as Date | undefined;

  if (createdAt === undefined) {
    return null;
  }

  const [day = ""] = toZonedClockTime(createdAt, timeZone).split("T");

  return formatDate(day);
};
