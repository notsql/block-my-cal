export const JobKind = {
  EmailSend: "email.send",
  CalendarUpsert: "calendar.upsert",
  CalendarCancel: "calendar.cancel",
  SheetSync: "sheet.sync",
} as const;
export type JobKind = (typeof JobKind)[keyof typeof JobKind];

export const JobStatus = {
  Pending: "pending",
  Running: "running",
  Done: "done",
  Failed: "failed",
} as const;
export type JobStatus = (typeof JobStatus)[keyof typeof JobStatus];
