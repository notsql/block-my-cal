import type { EventSettings } from "@bmc/models/event";
import {
  ChangeScope,
  EventAccess,
  EventFormat,
  EventMode,
} from "@bmc/models/event";

import type { Choice } from "@/components/form/choice-field";

export const SLOT_PRESETS = [15, 20, 30, 45, 60];
export const DEFAULT_DEADLINE_TIME = "18:00";
const DEFAULT_START_TIME = "09:00";
const DEFAULT_END_TIME = "18:00";

export const FORMAT_CHOICES: Choice<EventFormat>[] = [
  { value: EventFormat.Online, label: "Online" },
  { value: EventFormat.InPerson, label: "In person" },
  { value: EventFormat.Hybrid, label: "Hybrid" },
];

export const ACCESS_CHOICES: Choice<EventAccess>[] = [
  {
    value: EventAccess.Open,
    label: "Anyone with the link",
    description: "Share one public booking link.",
  },
  {
    value: EventAccess.InviteOnly,
    label: "Only people I invite",
    description: "Each guest gets a personal link by email.",
  },
];

export const MODE_CHOICES: Choice<EventMode>[] = [
  {
    value: EventMode.Immediate,
    label: "As each guest books",
    description:
      "A draft meeting is made the moment a guest picks their slots.",
  },
  {
    value: EventMode.Bulk,
    label: "Manually",
    description:
      "Guests pick slots, and you draft the meetings when you're ready.",
  },
];

export const CHANGE_SCOPE_CHOICES: Choice<ChangeScope>[] = [
  {
    value: ChangeScope.Nothing,
    label: "Nothing",
    description: "A booking stays as sent. Guests can still cancel it.",
  },
  {
    value: ChangeScope.TimesOnly,
    label: "Times only",
    description: "Who they meet and when. Their answers stay as sent.",
  },
  {
    value: ChangeScope.TimesAndAnswers,
    label: "Times and answers",
    description: "Their answers to your form too.",
  },
];

// Everything but the name and start date has a sensible default.
export const eventDefaults = (timeZone: string): EventSettings => ({
  name: "",
  startsOn: "",
  endsOn: "",
  startTime: DEFAULT_START_TIME,
  endTime: DEFAULT_END_TIME,
  slotMinutes: 30,
  format: EventFormat.Online,
  access: EventAccess.Open,
  mode: EventMode.Immediate,
  bulkDeadline: null,
  timeZone,
  groupCap: 1,
  hostsPerTeam: 1,
  maxTeams: null,
  requireRoom: false,
  autoReassign: false,
  allowedEmails: [],
  verifyEmail: false,
  allowLateChanges: false,
  changeScope: ChangeScope.TimesAndAnswers,
  thankYouMessage: "",
});
