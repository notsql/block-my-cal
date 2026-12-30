import type { EventDetail } from "../../-components/event-detail";
import type { Member } from "../../-components/people-types";
import { AvailabilityMessage } from "./availability-message";
import { MemberAvailability } from "./member-availability";
import { MemberSelect } from "./member-select";

export const OtherMembers = ({
  event,
  memberId,
  members,
  onMemberChange,
}: {
  event: EventDetail;
  // Whose times were asked for; the first member's show if it is none of `members`.
  memberId: string | undefined;
  members: Member[];
  onMemberChange: (memberId: string) => void;
}) => {
  const member = members.find(({ id }) => id === memberId) ?? members[0];

  if (member === undefined) {
    return (
      <AvailabilityMessage>There are no other members yet.</AvailabilityMessage>
    );
  }

  return (
    <>
      <MemberSelect
        members={members}
        onChange={onMemberChange}
        value={member.id}
      />
      <MemberAvailability event={event} member={member} />
    </>
  );
};
