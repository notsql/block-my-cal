import { useQueryClient } from "@tanstack/react-query";

import { editCache } from "@/lib/edit-cache";
import { orpc } from "@/utils/orpc";

import type { Member } from "./people-types";

// Changes the event's member list at once, before the server answers; returns the undo.
export const useEditMembers = (): ((
  eventId: string,
  change: (members: Member[]) => Member[]
) => Promise<() => void>) => {
  const queryClient = useQueryClient();

  return async (eventId, change) =>
    await editCache<Member[]>(
      queryClient,
      orpc.eventMember.list.key({ input: { eventId } }),
      change
    );
};

// The same member list with one member changed.
export const changeMember =
  (memberId: string, change: Partial<Member>) =>
  (members: Member[]): Member[] =>
    members.map((member) =>
      member.id === memberId ? { ...member, ...change } : member
    );
