import { z } from "zod";

// Any origin works: the check is only whether the path leaves it.
const BASE = "https://this-site.invalid";

// A path on this site only, so a crafted link can't send someone elsewhere after they sign in.
// Parsed the way a browser would, which drops tabs and newlines: "/\t/evil.com" is "//evil.com".
export const redirectPath = z
  .string()
  .startsWith("/")
  .refine((value) => new URL(value, BASE).origin === BASE);
