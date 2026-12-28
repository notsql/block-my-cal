import { localTimeZone } from "./local-time-zone";

// Whether times in the zone already read as the viewer's own clock, so need no zone beside them.
export const isLocalTimeZone = (timeZone: string): boolean =>
  timeZone === localTimeZone();
