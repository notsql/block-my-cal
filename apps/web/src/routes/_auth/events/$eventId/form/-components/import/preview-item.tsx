import type { FormItem } from "@bmc/models/form-item";
import { Checkbox } from "@bmc/ui/components/checkbox";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@bmc/ui/components/field";

import { kindLabel } from "../kind-labels";
import { shownOptions } from "../shown-options";

export const PreviewItem = ({
  checked,
  item,
  onCheckedChange,
}: {
  checked: boolean;
  item: FormItem;
  onCheckedChange: (ids: string[], checked: boolean) => void;
}) => {
  const { id } = item;
  const options = shownOptions(item);
  const detailsId = `${id}-details`;
  const summary = [kindLabel(item.kind), item.required ? "Required" : ""]
    .filter(Boolean)
    .join(" · ");

  const change = (next: boolean) => {
    onCheckedChange([id], next);
  };

  return (
    <li className="px-5 py-4">
      <Field orientation="horizontal">
        <Checkbox
          aria-describedby={detailsId}
          checked={checked}
          id={id}
          onCheckedChange={change}
        />
        <FieldContent className="min-w-0">
          <FieldLabel className="wrap-anywhere" htmlFor={id}>
            {item.label}
          </FieldLabel>
          <div className="wrap-anywhere" id={detailsId}>
            <FieldDescription>{summary}</FieldDescription>
            {options.length === 0 ? null : (
              <FieldDescription>{options.join(", ")}</FieldDescription>
            )}
          </div>
        </FieldContent>
      </Field>
    </li>
  );
};
