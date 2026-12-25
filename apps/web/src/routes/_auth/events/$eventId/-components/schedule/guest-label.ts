import type { Guest } from "./guest-types";

// A guest invited by email alone goes by it until they give their name.
export const guestLabel = ({
  email,
  name,
}: Pick<Guest, "email" | "name">): string => (name === "" ? email : name);
