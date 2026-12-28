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

import { ROLE_CHOICES } from "./role-choices";

const isRole = (value: unknown): value is MemberRole =>
  Object.values<unknown>(MemberRole).includes(value);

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
        items={ROLE_CHOICES}
        onValueChange={handleChange}
        value={field.state.value}
      >
        <SelectTrigger className="w-full" id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {ROLE_CHOICES.map(({ icon: Icon, label, value }) => (
            <SelectItem key={value} value={value}>
              <span className="flex items-center gap-2">
                <Icon aria-hidden="true" />
                {label}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
};
