import { z } from "zod";

// The server allows no more either.
const MAX_NAME_LENGTH = 100;

export const nameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter your name")
    .max(MAX_NAME_LENGTH, `Keep your name under ${MAX_NAME_LENGTH} characters`),
});
