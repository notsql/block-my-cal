import { z } from "zod";

export const linkSchema = z.object({
  url: z.string().trim().min(1, "Paste the form's link"),
});
