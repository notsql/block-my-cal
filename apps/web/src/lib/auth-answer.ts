export const UNREACHABLE =
  "We couldn't reach notcal. Check your connection and try again.";

export interface AuthFailure {
  code?: string;
  message?: string;
}

type AuthAnswer<Data> =
  { data: NonNullable<Data>; error: null } | { data: null; error: AuthFailure };

// Better Auth's client resolves with a refusal but throws when the request never gets through.
// Here both come back as an error.
export const authAnswer = async <Data>(
  request: Promise<AuthAnswer<Data>>
): Promise<AuthAnswer<Data>> => {
  try {
    return await request;
  } catch {
    return { data: null, error: {} };
  }
};

export const authErrorMessage = ({ message }: AuthFailure): string =>
  message || UNREACHABLE;
