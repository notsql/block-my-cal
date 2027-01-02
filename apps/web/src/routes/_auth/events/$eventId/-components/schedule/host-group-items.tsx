import {
  SelectGroup,
  SelectItem,
  SelectLabel,
} from "@bmc/ui/components/select";

import { TeamSwatch } from "@/components/event/team-swatch";
import { WithTooltip } from "@/components/with-tooltip";

import type { Member, Team } from "../people-types";
import { BusyLabel } from "./busy-label";
import type { HostGroup } from "./host-groups";
import { swatchIndexes } from "./host-groups";
import { HostName } from "./host-name";

// A host's dots, one per team they would cover, each named on hover; hollow when they
// cover none. The group heading already names the team to screen readers.
export const HostSwatches = ({
  indexes,
  teams,
}: {
  indexes: number[];
  teams: Team[];
}) => (
  <span className="flex gap-0.5">
    {(indexes.length === 0 ? [-1] : indexes).map((index) => (
      <WithTooltip key={index} label={teams[index]?.name ?? "No team"}>
        <span className="flex">
          <TeamSwatch index={index} />
        </span>
      </WithTooltip>
    ))}
  </span>
);

// A seat's choices under each team's heading; busy hosts are greyed out but pickable.
export const HostGroupItems = ({
  groups,
  isBusy,
  teams,
}: {
  groups: HostGroup[];
  isBusy: (member: Member) => boolean;
  teams: Team[];
}) =>
  groups.map((group) => (
    <SelectGroup key={group.key}>
      <SelectLabel>{group.label}</SelectLabel>
      {group.members.map((member) => (
        <SelectItem key={member.id} value={member.id}>
          <span className="flex flex-1 items-center gap-2">
            <HostSwatches
              indexes={swatchIndexes(group.index, member, teams)}
              teams={teams}
            />
            {isBusy(member) ? (
              <BusyLabel>
                <HostName host={member} />
              </BusyLabel>
            ) : (
              <HostName host={member} />
            )}
          </span>
        </SelectItem>
      ))}
    </SelectGroup>
  ));
