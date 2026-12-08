export const MeetingFormat = {
  Online: "online",
  InPerson: "in_person",
} as const;
export type MeetingFormat = (typeof MeetingFormat)[keyof typeof MeetingFormat];

export const MeetingStatus = {
  Draft: "draft",
  Sent: "sent",
  Cancelled: "cancelled",
} as const;
export type MeetingStatus = (typeof MeetingStatus)[keyof typeof MeetingStatus];
