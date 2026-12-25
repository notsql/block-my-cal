import { QueryClient } from "@tanstack/react-query";

// A query client already holding one list, as the screen would have loaded it.
export const cachedList = (
  key: string[],
  data: unknown
): { list: () => unknown; queryClient: QueryClient } => {
  const queryClient = new QueryClient();
  const queryKey = [...key, { input: {} }];
  queryClient.setQueryData(queryKey, data);

  return { list: () => queryClient.getQueryData(queryKey), queryClient };
};

// A server that has not answered yet.
export const neverSettles = (): Promise<never> => new Promise(() => undefined);

// A server call left waiting, to be refused when the test chooses.
export const refusedLater = (
  error = new Error("Refused")
): {
  call: () => Promise<never>;
  refuse: () => void;
} => {
  let refuse = (): void => undefined;
  const call = () =>
    new Promise<never>((_resolve, reject) => {
      refuse = () => {
        reject(error);
      };
    });

  return { call, refuse: () => refuse() };
};
