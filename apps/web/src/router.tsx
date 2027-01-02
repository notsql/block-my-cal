import { createRouter as createTanStackRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";

import { ErrorPage } from "./components/error-page";
import { NotFound } from "./components/not-found";
import { PageLoading } from "./components/page-loading";
import { loadCodeEarly } from "./lib/load-code-early";
import { pageTransition, watchHistorySwipes } from "./lib/page-transition";
import { routeTree } from "./routeTree.gen";
import { orpc } from "./utils/orpc";
import { createQueryClient } from "./utils/query-client";

export const getRouter = () => {
  const queryClient = createQueryClient();

  const router = createTanStackRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
    context: { orpc, queryClient },
    defaultViewTransition: pageTransition,
    defaultPendingComponent: PageLoading,
    defaultNotFoundComponent: NotFound,
    defaultErrorComponent: ErrorPage,
  });

  setupRouterSsrQueryIntegration({
    router,
    queryClient,
  });

  loadCodeEarly(router, queryClient);
  watchHistorySwipes();

  return router;
};

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
