import { z } from "zod";

export const ScheduleView = {
  Table: "table",
  Calendar: "calendar",
} as const;
export type ScheduleView = (typeof ScheduleView)[keyof typeof ScheduleView];

// The view is in the address, there and on each guest's page, which leads back to it.
export const viewSearchSchema = z.object({
  view: z.enum(ScheduleView).optional().catch(undefined),
});

type ViewSearch = z.infer<typeof viewSearchSchema>;

// For links between them. Other pages have views of their own, which are dropped.
export const keepView = ({ view }: { view?: unknown }): ViewSearch =>
  viewSearchSchema.parse({ view });
