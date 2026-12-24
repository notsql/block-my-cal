// Names go into invitation emails, so they cannot carry a long message.
export const MAX_NAME_LENGTH = 100;

// Nobody can fix the name a provider sends in the middle of signing in, so it is made to fit
// rather than refused.
export const providerName = (profile: {
  name?: string;
  email?: string;
}): string => {
  const name = profile.name?.trim();

  if (name) {
    return name.slice(0, MAX_NAME_LENGTH);
  }

  const [localPart = ""] = (profile.email ?? "").split("@");

  return localPart.slice(0, MAX_NAME_LENGTH);
};
