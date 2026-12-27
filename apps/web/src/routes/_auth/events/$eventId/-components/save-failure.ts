import { ORPCError } from "@orpc/client";

import { errorMessage } from "@/lib/error-message";

const COULD_NOT_SAVE =
  "We couldn't save this. Check your connection and try again.";

// The API says why it refused. A dropped connection has only the browser's own words.
export const failureMessage = (error: Error | null): string | null => {
  if (error === null) {
    return null;
  }

  return error instanceof ORPCError
    ? errorMessage(error, COULD_NOT_SAVE)
    : COULD_NOT_SAVE;
};
