import { MemberRole } from "@bmc/models/event-member";
import { Field, FieldLabel } from "@bmc/ui/components/field";
import {
  NativeSelect,
  NativeSelectOption,
} from "@bmc/ui/components/native-select";
import type { ChangeEvent } from "react";
import { useId } from "react";

import { useFieldContext } from "@/components/form/form-context";

const isRole = (value: string): value is MemberRole =>
  Object.values<string>(MemberRole).includes(value);

export const RoleSelect = () => {
  const field = useFieldContext<MemberRole>();
  const id = useId();
  const handleChange = (event: ChangeEvent<HTMLSelectElement>) => {
    if (isRole(event.target.value)) {
      field.handleChange(event.target.value);
    }
  };

  return (
    <Field>
      <FieldLabel htmlFor={id}>Role</FieldLabel>
      <NativeSelect
        className="w-full"
        id={id}
        onChange={handleChange}
        value={field.state.value}
      >
        <NativeSelectOption value={MemberRole.Host}>Host</NativeSelectOption>
        <NativeSelectOption value={MemberRole.Organiser}>
          Organiser
        </NativeSelectOption>
      </NativeSelect>
    </Field>
  );
};
