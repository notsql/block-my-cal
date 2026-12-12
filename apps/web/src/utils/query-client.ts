import { QueryCache, QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";

const COULD_NOT_LOAD =
  "We couldn't load this. Check your connection and try again.";

export const createQueryClient = (): QueryClient =>
  new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (query.meta?.showsOwnError === true) {
          return;
        }

        toast.error(errorMessage(error, COULD_NOT_LOAD), {
          action: {
            label: "Try again",
            onClick: () => {
              query.invalidate();
            },
          },
        });
      },
    }),
    defaultOptions: { queries: { staleTime: 60 * 1000 } },
  });

declare module "@tanstack/react-query" {
  interface Register {
    // Set on a query whose screen explains its own failure, so no toast repeats it.
    queryMeta: { showsOwnError?: boolean };
  }
}
