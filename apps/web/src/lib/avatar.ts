import { Avatar, Style } from "@dicebear/core/lite";
import neutralStyle from "@dicebear/styles/notionists-neutral.json";

const style = new Style(neutralStyle);

// Seeded with the user ID, which never changes, so the face never does either.
export const avatarFor = (userId: string): string =>
  new Avatar(style, { seed: userId }).toDataUri();
