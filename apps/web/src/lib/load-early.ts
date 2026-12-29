import type {
  FetchQueryOptions,
  QueryClient,
  QueryFunctionContext,
  QueryKey,
} from "@tanstack/react-query";

// React Query's own number for a page's queries, which it leaves out for a loader's.
const RETRIES = 3;

// What a route's loader is called with, of which this much matters here.
export interface Visit {
  // Aborted once the page is left.
  abortController: AbortController;
  context: { queryClient: QueryClient };
  // Whether a link is only being hovered.
  preload: boolean;
}

const isShown = (queryClient: QueryClient, queryKey: QueryKey): boolean =>
  queryClient.getQueryCache().find({ exact: true, queryKey })?.isActive() ===
  true;

// Until a page on screen uses the query, or the visit is over.
const untilShown = async (
  { abortController: { signal }, context: { queryClient } }: Visit,
  queryKey: QueryKey
): Promise<void> => {
  if (signal.aborted || isShown(queryClient, queryKey)) {
    return;
  }

  const { promise, resolve } = Promise.withResolvers<void>();
  const unsubscribe = queryClient.getQueryCache().subscribe(() => {
    if (isShown(queryClient, queryKey)) {
      resolve();
    }
  });
  signal.addEventListener("abort", () => resolve(), { once: true });

  await promise;
  unsubscribe();
};

// Starts a page's query from its loader, before the page asks for it. Never rejects: undefined
// if it failed, which the page reports once it is on screen.
export const loadEarly = async <Data, Key extends QueryKey>(
  visit: Visit,
  options: FetchQueryOptions<Data, Error, Data, Key>
): Promise<Data | undefined> => {
  const { queryClient } = visit.context;
  const { queryFn, queryKey } = options;
  const isRetried = queryClient.getDefaultOptions().queries?.retry !== false;

  if (typeof queryFn !== "function") {
    return;
  }

  const load = async (context: QueryFunctionContext<Key>): Promise<Data> => {
    try {
      return await queryFn(context);
    } catch (error) {
      // Kept for the page, so that it counts as the page's own first try.
      if (!visit.preload) {
        await untilShown(visit, queryKey);
      }

      throw error;
    }
  };

  try {
    const shown = queryClient
      .getQueryCache()
      .find<Data>({ exact: true, queryKey });

    // The page on screen looks after it, so hovering a link must not ask, or fail, again.
    if (shown?.isActive()) {
      return shown.state.data ?? (await shown.promise);
    }

    return await queryClient.fetchQuery({
      ...options,
      meta: { ...options.meta, isEarly: true },
      queryFn: load,
      // Only worth trying again while a page is waiting for it.
      retry: (failures) =>
        isRetried && failures < RETRIES && isShown(queryClient, queryKey),
    });
  } catch {
    // The page's own query reports it.
  }
};
