import { z } from "zod";

export const AvailabilityView = {
  Members: "members",
  Own: "own",
} as const;
export type AvailabilityView =
  (typeof AvailabilityView)[keyof typeof AvailabilityView];

// Whose times are shown, kept in the address so a refresh or a shared link reopens them.
export const availabilitySearchSchema = z.object({
  member: z.string().optional().catch(undefined),
  view: z.enum(AvailabilityView).optional().catch(undefined),
});

export const isAvailabilityView = (value: unknown): value is AvailabilityView =>
  Object.values<unknown>(AvailabilityView).includes(value);
