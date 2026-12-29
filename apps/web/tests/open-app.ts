import { RouterProvider } from "@tanstack/react-router";
import { render } from "@testing-library/react";
import { createElement } from "react";

import { getRouter } from "@/router";

// The whole app at an address, with its own router and query client. Failed queries are tried
// again as often as in the app, but without the wait between tries.
export const openApp = (address: string) => {
  window.history.replaceState(null, "", address);
  const router = getRouter();
  const { queryClient } = router.options.context;
  const defaults = queryClient.getDefaultOptions();
  queryClient.setDefaultOptions({
    ...defaults,
    queries: { ...defaults.queries, retryDelay: 0 },
  });

  render(createElement(RouterProvider, { router }));

  return { queryClient, router };
};
