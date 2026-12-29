import type { avatarFor } from "@/lib/avatar";

type AvatarFor = typeof avatarFor;

let loaded: AvatarFor | undefined;

export const loadedAvatar = (): AvatarFor | undefined => loaded;

// The artwork is large, so it is only fetched once an avatar is on screen. Undefined if it can't be.
export const loadAvatar = async (): Promise<AvatarFor | undefined> => {
  try {
    const avatar = await import("@/lib/avatar");
    loaded = avatar.avatarFor;
  } catch {
    // The next avatar to appear tries again.
  }

  return loaded;
};
