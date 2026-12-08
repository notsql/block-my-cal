import { ORPCError } from "@orpc/server";

// Every message a client sees is prefixed with the module that threw it, e.g. "[event] Event not found".
export const moduleError = <TCode extends string>(
  module: string,
  code: TCode,
  message: string
): ORPCError<TCode, unknown> =>
  new ORPCError(code, { message: `[${module}] ${message}` });
