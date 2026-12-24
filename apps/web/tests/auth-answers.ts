// How Better Auth's client answers a call: it runs the callbacks, wherever they were given,
// then resolves with the same result.
interface Callbacks {
  onError?: (context: never) => unknown;
  onSuccess?: (context: never) => unknown;
}

interface AuthError {
  code?: string;
  message?: string;
  status?: number;
  statusText?: string;
}

const callbacksIn = (body: unknown, options: unknown): Callbacks[] => {
  const inBody = (body as { fetchOptions?: Callbacks } | undefined)
    ?.fetchOptions;

  return [inBody, options as Callbacks | undefined].filter(
    (callbacks) => callbacks !== undefined
  );
};

export const answersWith = (data: object) =>
  (async (body?: unknown, options?: unknown) => {
    await Promise.all(
      callbacksIn(body, options).map((callbacks) =>
        callbacks.onSuccess?.({ data } as never)
      )
    );

    return { data, error: null };
  }) as never;

export const refusesWith = (error: AuthError) =>
  (async (body?: unknown, options?: unknown) => {
    await Promise.all(
      callbacksIn(body, options).map((callbacks) =>
        callbacks.onError?.({ error } as never)
      )
    );

    return { data: null, error };
  }) as never;
