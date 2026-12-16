import type { QueryClient, QueryKey } from "@tanstack/react-query";

// Shows a change before the server answers: every cached copy of the query is edited at
// once, and the returned undo puts them all back if the server refuses it.
export const editCache = async <TData>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  change: (data: TData) => TData
): Promise<() => void> => {
  // A refetch already on its way would land on top of the edit with the old data.
  await queryClient.cancelQueries({ queryKey });

  const previous = queryClient.getQueriesData<TData>({ queryKey });

  for (const [key, data] of previous) {
    if (data !== undefined) {
      queryClient.setQueryData<TData>(key, change(data));
    }
  }

  return () => {
    for (const [key, data] of previous) {
      queryClient.setQueryData(key, data);
    }
  };
};
