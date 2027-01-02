import { ORPCError, ValidationError } from "@orpc/server";

// Every message a client sees is prefixed with the module that threw it, e.g. "[event] Event not found".
export const moduleError = <TCode extends string>(
  module: string,
  code: TCode,
  message: string
): ORPCError<TCode, unknown> =>
  new ORPCError(code, { message: `[${module}] ${message}` });

const SERVER_ERROR_STATUS = 500;

// For the handlers' onError: a 4xx is a refusal the code meant (not found, invalid input, rate
// limited), so only crashes and 5xx are logged.
export const logUnexpectedError = (error: unknown): void => {
  if (error instanceof ORPCError && error.status < SERVER_ERROR_STATUS) {
    return;
  }

  console.error(error);
};

// For the handlers' onError: input of the wrong shape most likely comes from a page left open
// since an earlier version, which a refresh replaces. oRPC's own message says nothing of use.
export const explainInvalidInput = (error: unknown): void => {
  if (
    error instanceof ORPCError &&
    error.code === "BAD_REQUEST" &&
    error.cause instanceof ValidationError
  ) {
    throw new ORPCError(error.code, {
      cause: error.cause,
      data: error.data,
      message: "That didn't work. Refresh the page and try again.",
    });
  }
};

const UNIQUE_VIOLATION = "23505";

// Drizzle wraps the driver's error, so the Postgres code can sit on any cause.
export const isUniqueViolation = (error: unknown): boolean => {
  let current = error;

  while (current instanceof Error) {
    if ("code" in current && current.code === UNIQUE_VIOLATION) {
      return true;
    }

    current = current.cause;
  }

  return false;
};
