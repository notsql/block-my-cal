import { Label } from "@bmc/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@bmc/ui/components/select";
import { useId } from "react";

import { PAGE_SIZES } from "./schedule-rows";

const ITEMS = PAGE_SIZES.map((size) => ({ label: String(size), value: size }));

export const PageSizeSelect = ({
  onChange,
  value,
}: {
  onChange: (size: number) => void;
  value: number;
}) => {
  const id = useId();

  const handleChange = (size: number | null) => {
    if (size === null) {
      return;
    }

    onChange(size);
  };

  return (
    <div className="flex items-center gap-2">
      <Label className="whitespace-nowrap" htmlFor={id}>
        Rows per page
      </Label>
      <Select items={ITEMS} onValueChange={handleChange} value={value}>
        <SelectTrigger className="bg-card w-20 tabular-nums" id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="min-w-20 tabular-nums">
          {ITEMS.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};
