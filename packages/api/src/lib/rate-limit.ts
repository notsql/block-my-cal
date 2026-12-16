import type { RateLimiter } from "../context";
import { moduleError } from "./errors";

// Throws TOO_MANY_REQUESTS once the limiter has refused this key.
export const enforceLimit = async (
  limiter: RateLimiter,
  key: string,
  module: string
): Promise<void> => {
  const { success } = await limiter.limit({ key });

  if (!success) {
    throw moduleError(
      module,
      "TOO_MANY_REQUESTS",
      "Too many requests; try again later"
    );
  }
};
