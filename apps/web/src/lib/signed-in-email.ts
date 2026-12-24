import { authClient } from "@/lib/auth-client";

// A failed check must not read as "signed out": that would offer a signed-in visitor a new account.
export const signedInUser = async () => {
  const session = await authClient.getSession();

  if (session.error !== null) {
    throw new Error("We couldn't check whether you're signed in.");
  }

  return session.data?.user ?? null;
};

export const signedInEmail = async (): Promise<string | null> =>
  (await signedInUser())?.email ?? null;
