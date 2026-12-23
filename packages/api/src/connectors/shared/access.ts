// A linked Better Auth account; its owner is needed to refresh the token.
export interface LinkedAccount {
  id: string;
  userId: string;
}

export interface ClientConfig {
  fetch?: typeof globalThis.fetch;
  getAccessToken: (account: LinkedAccount) => Promise<string>;
}

// The service no longer accepts the account's access. Each client throws its own kind.
export class AccessError extends Error {}

type AccessErrorClass = new (
  message: string,
  options?: ErrorOptions
) => AccessError;

export const accessTokenFor = async (
  config: ClientConfig,
  account: LinkedAccount,
  RefusedError: AccessErrorClass
): Promise<string> => {
  try {
    return await config.getAccessToken(account);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new RefusedError(`Could not refresh access: ${reason}`, {
      cause: error,
    });
  }
};
