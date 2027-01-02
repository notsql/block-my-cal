import { EmailText } from "@/components/email-text";

import type { Guest } from "./guest-types";

// A guest's name at a limited width, or their email until they give one.
export const GuestName = ({ guest }: { guest: Guest }) => {
  if (guest.name === "") {
    return <EmailText email={guest.email} />;
  }

  return (
    <span className="block max-w-56 truncate" title={guest.name}>
      {guest.name}
    </span>
  );
};
