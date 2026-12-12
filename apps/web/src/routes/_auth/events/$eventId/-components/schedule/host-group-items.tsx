import {
  SelectGroup,
  SelectItem,
  SelectLabel,
} from "@bmc/ui/components/select";

import { TeamSwatch } from "@/components/event/team-swatch";

import type { Member } from "../people-types";
import { BusyLabel } from "./busy-label";
import type { HostGroup } from "./host-groups";
import { nameOf } from "./host-groups";

// A seat's choices under each team's heading; busy hosts are greyed out but pickable.
export const HostGroupItems = ({
  groups,
  isBusy,
}: {
  groups: HostGroup[];
  isBusy: (member: Member) => boolean;
}) =>
  groups.map((group) => (
    <SelectGroup key={group.key}>
      <SelectLabel>{group.label}</SelectLabel>
      {group.members.map((member) => (
        <SelectItem key={member.id} value={member.id}>
          <TeamSwatch index={group.index ?? -1} />
          {isBusy(member) ? (
            <BusyLabel>{nameOf(member)}</BusyLabel>
          ) : (
            nameOf(member)
          )}
        </SelectItem>
      ))}
    </SelectGroup>
  ));
