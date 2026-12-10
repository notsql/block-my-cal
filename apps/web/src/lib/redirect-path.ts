import z from "zod";

// A path on this site only, so a crafted link can't send someone elsewhere after they sign in.
export const redirectPath = z.string().regex(/^\/(?![/\\])/u);
