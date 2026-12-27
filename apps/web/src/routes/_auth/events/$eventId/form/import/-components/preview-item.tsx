import type { FormItemSettings } from "@bmc/models/form-item";
import { FormItemKind } from "@bmc/models/form-item";
import { Checkbox } from "@bmc/ui/components/checkbox";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@bmc/ui/components/field";

import { kindLabel } from "../../-components/kind-labels";

export const PreviewItem = ({
  checked,
  id,
  item,
  onCheckedChange,
}: {
  checked: boolean;
  id: string;
  item: FormItemSettings;
  onCheckedChange: (id: string, checked: boolean) => void;
}) => {
  const detailsId = `${id}-details`;
  const summary = [
    item.kind === FormItemKind.Section ? "Section" : kindLabel(item.kind),
    item.required ? "Required" : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const change = (next: boolean) => {
    onCheckedChange(id, next);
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
            {item.options.length === 0 ? null : (
              <FieldDescription>{item.options.join(", ")}</FieldDescription>
            )}
          </div>
        </FieldContent>
      </Field>
    </li>
  );
};
