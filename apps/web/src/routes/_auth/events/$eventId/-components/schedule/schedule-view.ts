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

// For links between them.
export const keepView = ({ view }: ViewSearch): ViewSearch => ({ view });
