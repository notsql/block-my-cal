export const ScheduleView = {
  Table: "table",
  Calendar: "calendar",
} as const;
export type ScheduleView = (typeof ScheduleView)[keyof typeof ScheduleView];
