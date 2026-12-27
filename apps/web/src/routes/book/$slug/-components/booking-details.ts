import { z } from "zod";

export const emailRule = z.email(
  "Enter an email address like name@example.com"
);

export const detailsSchema = z.object({
  name: z.string().trim().min(1, "Enter your name"),
  email: emailRule,
});

export const NO_DETAILS = { name: "", email: "" };
