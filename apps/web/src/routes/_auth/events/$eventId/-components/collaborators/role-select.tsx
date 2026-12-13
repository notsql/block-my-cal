import { MemberRole } from "@bmc/models/event-member";
import { Field, FieldLabel } from "@bmc/ui/components/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@bmc/ui/components/select";
import { useId } from "react";

import { useFieldContext } from "@/components/form/form-context";

const isRole = (value: unknown): value is MemberRole =>
  Object.values<unknown>(MemberRole).includes(value);

const ROLES = [
  { value: MemberRole.Host, label: "Host" },
  { value: MemberRole.Organiser, label: "Organiser" },
];

export const RoleSelect = () => {
  const field = useFieldContext<MemberRole>();
  const id = useId();
  const handleChange = (picked: unknown) => {
    if (!isRole(picked)) {
      return;
    }

    field.handleChange(picked);
  };

  return (
    <Field>
      <FieldLabel htmlFor={id}>Role</FieldLabel>
      <Select
        items={ROLES}
        onValueChange={handleChange}
        value={field.state.value}
      >
        <SelectTrigger className="w-full" id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {ROLES.map(({ label, value }) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
};
