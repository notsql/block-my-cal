import type { QueryClient } from "@tanstack/react-query";
import type { AnyRouter } from "@tanstack/react-router";

import { isSessionKnown } from "@/lib/session";

// Asks for a signed-in page's code alongside the session check, which the router waits for before
// fetching any itself. A failure is left for the router's own attempt to report.
export const loadCodeEarly = (
  router: AnyRouter,
  queryClient: QueryClient
): void => {
  router.subscribe("onBeforeLoad", ({ toLocation }) => {
    if (isSessionKnown(queryClient)) {
      return;
    }

    const [matchedRoutes] = router.getMatchedRoutes(toLocation.pathname);

    if (!matchedRoutes.some(({ id }) => id === "/_auth")) {
      return;
    }

    for (const route of matchedRoutes) {
      router.loadRouteChunk(route)?.catch(() => undefined);
    }
  });
};
