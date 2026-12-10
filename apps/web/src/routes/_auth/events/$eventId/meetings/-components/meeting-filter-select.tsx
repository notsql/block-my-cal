import {
  NativeSelect,
  NativeSelectOption,
} from "@bmc/ui/components/native-select";
import type { ChangeEvent } from "react";

import { MEETING_FILTER_LABELS, MeetingFilter } from "./filter-meetings";

const isFilter = (value: string): value is MeetingFilter =>
  Object.values<string>(MeetingFilter).includes(value);

export const MeetingFilterSelect = ({
  counts,
  onChange,
  value,
}: {
  counts: Map<MeetingFilter, number>;
  onChange: (filter: MeetingFilter) => void;
  value: MeetingFilter;
}) => {
  const handleChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const { value: picked } = event.target;
    onChange(isFilter(picked) ? picked : MeetingFilter.All);
  };

  return (
    <NativeSelect
      aria-label="Show"
      className="w-full sm:w-56"
      onChange={handleChange}
      value={value}
    >
      {MEETING_FILTER_LABELS.map(([filter, label]) => (
        <NativeSelectOption key={filter} value={filter}>
          {label} ({counts.get(filter) ?? 0})
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
};
