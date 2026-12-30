import { RouterProvider } from "@tanstack/react-router";
import { render } from "@testing-library/react";
import { createElement } from "react";

import { getRouter } from "@/router";

// The whole app at an address, with its own router and query client. Failed queries are tried
// again as often as in the app, but without the wait between tries. With `showsPendingAtOnce`,
// what stands in for a loading page shows without the router's usual wait before it.
export const openApp = (
  address: string,
  { showsPendingAtOnce = false }: { showsPendingAtOnce?: boolean } = {}
) => {
  window.history.replaceState(null, "", address);
  const router = getRouter();
  const { queryClient } = router.options.context;
  const defaults = queryClient.getDefaultOptions();
  queryClient.setDefaultOptions({
    ...defaults,
    queries: { ...defaults.queries, retryDelay: 0 },
  });

  if (showsPendingAtOnce) {
    router.update({
      ...router.options,
      defaultPendingMinMs: 0,
      defaultPendingMs: 0,
    });
  }

  // The app draws its own <html>. Inside the usual <div>, React would never stop looking for the
  // root of an event once a popup had opened in the body.
  render(createElement(RouterProvider, { router }), {
    container: document as never,
  });

  return { queryClient, router };
};
