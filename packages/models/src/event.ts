export const EVENT_MODES = ["immediate", "bulk"] as const;
export type EventMode = (typeof EVENT_MODES)[number];

export const EVENT_FORMATS = ["online", "in_person", "hybrid"] as const;
export type EventFormat = (typeof EVENT_FORMATS)[number];

export const EVENT_ACCESSES = ["open", "invite_only"] as const;
export type EventAccess = (typeof EVENT_ACCESSES)[number];

export const EVENT_STATUSES = ["draft", "open", "closed"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];
