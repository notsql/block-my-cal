export const JOB_KINDS = [
  "email.send",
  "calendar.upsert",
  "calendar.cancel",
] as const;
export type JobKind = (typeof JOB_KINDS)[number];

export const JOB_STATUSES = ["pending", "running", "done", "failed"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];
