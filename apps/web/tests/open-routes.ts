import type { QueryClient } from "@tanstack/react-query";
import { QueryClientProvider } from "@tanstack/react-query";
import type { AnyRoute } from "@tanstack/react-router";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render } from "@testing-library/react";
import { createElement } from "react";

import { createQueryClient } from "@/utils/query-client";

interface FileRoute {
  update: (options: never) => unknown;
}

// Opens an address with one real route, so its search params, checks and redirects all run.
// The other places it can lead to are blank pages. A layout route is given a blank child; a page
// that sits under the signed-in layout is given that layout.
export const openRoute = async ({
  address,
  blank,
  child,
  id,
  layout,
  path,
  queryClient = createQueryClient(),
  route,
}: {
  address: string;
  blank: string[];
  child?: string;
  id: string;
  layout?: { id: string; route: unknown };
  path?: string;
  queryClient?: QueryClient;
  route: unknown;
}) => {
  const rootRoute = createRootRoute();
  const layoutRoute =
    layout === undefined
      ? undefined
      : ((layout.route as FileRoute).update({
          id: layout.id,
          getParentRoute: () => rootRoute,
        } as never) as AnyRoute);
  const subject = (route as FileRoute).update({
    id,
    path,
    getParentRoute: () => layoutRoute ?? rootRoute,
  } as never) as AnyRoute;
  const blankRoute = (at: string, parent: AnyRoute): AnyRoute =>
    createRoute({
      path: at,
      getParentRoute: () => parent,
      component: () => null,
    } as never) as never;

  if (child !== undefined) {
    subject.addChildren([blankRoute(child, subject)]);
  }

  layoutRoute?.addChildren([subject]);

  const router = createRouter({
    routeTree: (rootRoute as AnyRoute).addChildren([
      layoutRoute ?? subject,
      ...blank.map((at) => blankRoute(at, rootRoute as never)),
    ] as never) as never,
    history: createMemoryHistory({ initialEntries: [address] }),
    context: { queryClient } as never,
  });

  render(
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(RouterProvider, { router } as never)
    )
  );
  await router.load();

  return { queryClient, router };
};
