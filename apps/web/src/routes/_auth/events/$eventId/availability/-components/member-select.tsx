import { Label } from "@bmc/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@bmc/ui/components/select";
import { useId } from "react";

import type { Member } from "../../-components/people-types";
import { nameOf } from "../../-components/schedule/host-groups";

export const MemberSelect = ({
  members,
  onChange,
  value,
}: {
  members: Member[];
  onChange: (memberId: string) => void;
  value: string;
}) => {
  const id = useId();
  const items = members.map((member) => ({
    label: nameOf(member),
    value: member.id,
  }));

  const handleChange = (picked: string | null) => {
    if (picked === null) {
      return;
    }

    onChange(picked);
  };

  return (
    <div className="max-sm:bg-card flex items-center gap-3 px-5 pb-3 max-sm:-mx-5 sm:px-6 sm:pb-5">
      <Label htmlFor={id}>Member</Label>
      <Select items={items} onValueChange={handleChange} value={value}>
        <SelectTrigger className="min-w-0 max-sm:flex-1 sm:w-72" id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};
