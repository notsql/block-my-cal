import { MemberRole } from "@bmc/models/event-member";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@bmc/ui/components/select";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { Member } from "../people-types";
import { changeMember, useEditMembers } from "../use-edit-members";
import { useRefreshPeople } from "../use-refresh-people";
import { ROLE_CHOICES } from "./role-choices";

const isRole = (value: unknown): value is MemberRole =>
  Object.values<unknown>(MemberRole).includes(value);

// Changes someone's role in place. The last organiser cannot become a host: the API
// refuses to leave an event without one.
export const MemberRoleSelect = ({
  canDemote,
  member,
}: {
  canDemote: boolean;
  member: Member;
}) => {
  const refresh = useRefreshPeople();
  const editMembers = useEditMembers();
  const setRole = useMutation(
    orpc.eventMember.setRole.mutationOptions({
      onMutate: async ({ eventId, memberId, role }) =>
        await editMembers(eventId, changeMember(memberId, { role })),
      onError: (error, _change, undo) => {
        undo?.();
        toast.error(errorMessage(error, "We couldn't change their role."));
      },
      onSettled: refresh,
    })
  );

  const change = (role: unknown) => {
    if (!isRole(role) || role === member.role) {
      return;
    }

    setRole.mutate({ eventId: member.eventId, memberId: member.id, role });
  };

  return (
    <Select
      disabled={setRole.isPending}
      items={ROLE_CHOICES}
      onValueChange={change}
      value={member.role}
    >
      <SelectTrigger aria-label={`Role for ${member.email}`}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {ROLE_CHOICES.map(({ icon: Icon, label, value }) => (
          <SelectItem
            disabled={value === MemberRole.Host && !canDemote}
            key={value}
            value={value}
          >
            <span className="flex items-center gap-2">
              <Icon aria-hidden="true" />
              {label}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
