import { ORPCError } from "@orpc/client";

export const isRefusal = (error: unknown, code: string): boolean =>
  error instanceof ORPCError && error.code === code;
