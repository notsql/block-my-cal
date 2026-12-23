import type { QueryClient } from "@tanstack/react-query";

import type { renderWithRouter } from "./render-with-router";

// What an account leaves in the cache as it moves around the app.
const ACCOUNT_DATA = [
  { key: ["event", "list"], data: [{ id: "evt_1", name: "Interviews" }] },
  { key: ["event", "get", { input: { eventId: "evt_1" } }], data: { id: 1 } },
  { key: ["eventMember", "list"], data: [{ email: "ada@example.com" }] },
  { key: ["guest", "list"], data: [{ email: "gina@example.com" }] },
];

export const cacheAccountData = (queryClient: QueryClient): void => {
  for (const { key, data } of ACCOUNT_DATA) {
    queryClient.setQueryData(key, data);
  }
};

const cachedAccountData = (queryClient: QueryClient) =>
  ACCOUNT_DATA.filter(({ key }) => queryClient.getQueryData(key) !== undefined);

export const holdsAllAccountData = (queryClient: QueryClient): boolean =>
  ACCOUNT_DATA.every(({ key, data }) => queryClient.getQueryData(key) === data);

// What was still cached at the moment the app first navigated.
export const watchAccountDataAtNavigation = (
  router: ReturnType<typeof renderWithRouter>["router"],
  queryClient: QueryClient
): (() => unknown[]) => {
  let seen: unknown[] | undefined;

  router.history.subscribe(() => {
    seen ??= cachedAccountData(queryClient);
  });

  return () => {
    if (seen === undefined) {
      throw new Error("The app has not navigated");
    }

    return seen;
  };
};
