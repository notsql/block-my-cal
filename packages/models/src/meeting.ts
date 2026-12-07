export const MEETING_FORMATS = ["online", "in_person"] as const;
export type MeetingFormat = (typeof MEETING_FORMATS)[number];

export const MEETING_STATUSES = ["draft", "sent", "cancelled"] as const;
export type MeetingStatus = (typeof MEETING_STATUSES)[number];
