import { authClient } from "@/lib/auth-client";

// A failed check must not read as "signed out": that would offer a signed-in visitor a new account.
export const signedInEmail = async (): Promise<string | null> => {
  const session = await authClient.getSession();

  if (session.error !== null) {
    throw new Error("We couldn't check whether you're signed in.");
  }

  return session.data?.user.email ?? null;
};
