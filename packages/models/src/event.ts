export const EventMode = {
  Immediate: "immediate",
  Bulk: "bulk",
} as const;
export type EventMode = (typeof EventMode)[keyof typeof EventMode];

export const EventFormat = {
  Online: "online",
  InPerson: "in_person",
  Hybrid: "hybrid",
} as const;
export type EventFormat = (typeof EventFormat)[keyof typeof EventFormat];

export const EventAccess = {
  Open: "open",
  InviteOnly: "invite_only",
} as const;
export type EventAccess = (typeof EventAccess)[keyof typeof EventAccess];

export const EventStatus = {
  Draft: "draft",
  Open: "open",
  Closed: "closed",
} as const;
export type EventStatus = (typeof EventStatus)[keyof typeof EventStatus];
