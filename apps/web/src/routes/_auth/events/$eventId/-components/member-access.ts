import { MemberRole, MemberStatus } from "@bmc/models/event-member";

import type { Member } from "./people-types";

const isActiveOrganiser = (member: Member): boolean =>
  member.role === MemberRole.Organiser && member.status === MemberStatus.Active;

// The API refuses to leave an event with no active organiser, so the button is not offered.
export const canRemoveMember = (members: Member[], member: Member): boolean => {
  if (!isActiveOrganiser(member)) {
    return true;
  }

  return members.some(
    (other) => other.id !== member.id && isActiveOrganiser(other)
  );
};
