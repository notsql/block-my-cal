import type { GuestStatus } from "./guest";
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

// What an organiser sets when creating or updating an event.
export interface EventSettings {
  access: EventAccess;
  autoReassign?: boolean;
  bulkDeadline?: Date | null;
  // YYYY-MM-DD in the event's time zone; null for an ongoing event.
  endsOn?: string | null;
  format: EventFormat;
  groupCap?: number;
  hostsPerTeam?: number;
  maxTeams?: number | null;
  mode: EventMode;
  name: string;
  requireRoom?: boolean;
  slotMinutes: number;
  startsOn: string;
  timeZone: string;
}

// What a guest sees on the booking page, with the teams to choose from.
export interface PublicEvent {
  access: EventAccess;
  bulkDeadline: Date | null;
  endsOn: string | null;
  format: EventFormat;
  maxTeams: number | null;
  mode: EventMode;
  name: string;
  publicSlug: string;
  slotMinutes: number;
  startsOn: string;
  status: EventStatus;
  teams: { id: string; name: string }[];
  timeZone: string;
}

// What an organiser sees first: where guests stand, how busy each host is, and what to fix.
export interface EventDashboard {
  guestCounts: Record<GuestStatus, number>;
  hostLoads: { email: string; meetingCount: number; memberId: string }[];
  meetingsNeedingAttention: string[];
}
