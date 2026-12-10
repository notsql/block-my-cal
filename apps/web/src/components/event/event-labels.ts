import { EventFormat } from "@bmc/models/event";

export const FORMAT_LABEL: Record<EventFormat, string> = {
  [EventFormat.Online]: "Online",
  [EventFormat.InPerson]: "In person",
  [EventFormat.Hybrid]: "Online and in person",
};
