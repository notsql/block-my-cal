import { GuestStatus } from "@bmc/models/guest";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@bmc/ui/components/input-group";
import {
  NativeSelect,
  NativeSelectOption,
} from "@bmc/ui/components/native-select";
import { SearchIcon } from "lucide-react";
import type { ChangeEvent } from "react";

import { GUEST_STATUS_LABELS } from "../../-components/guest-status-labels";

const ALL = "all";

const isStatus = (value: string): value is GuestStatus =>
  Object.values<string>(GuestStatus).includes(value);

export const GuestFilters = ({
  counts,
  onQueryChange,
  onStatusChange,
  query,
  status,
  total,
}: {
  counts: Map<GuestStatus, number>;
  onQueryChange: (query: string) => void;
  onStatusChange: (status: GuestStatus | null) => void;
  query: string;
  status: GuestStatus | null;
  total: number;
}) => {
  const handleQuery = (event: ChangeEvent<HTMLInputElement>) => {
    onQueryChange(event.target.value);
  };
  const handleStatus = (event: ChangeEvent<HTMLSelectElement>) => {
    const { value } = event.target;
    onStatusChange(isStatus(value) ? value : null);
  };

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <InputGroup className="sm:flex-1">
        <InputGroupAddon>
          <SearchIcon aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          aria-label="Search guests"
          onChange={handleQuery}
          placeholder="Search by name or email"
          type="search"
          value={query}
        />
      </InputGroup>
      <NativeSelect
        aria-label="Status"
        className="w-full sm:w-56"
        onChange={handleStatus}
        value={status ?? ALL}
      >
        <NativeSelectOption value={ALL}>
          All guests ({total})
        </NativeSelectOption>
        {GUEST_STATUS_LABELS.map(([value, label]) => (
          <NativeSelectOption key={value} value={value}>
            {label} ({counts.get(value) ?? 0})
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  );
};
