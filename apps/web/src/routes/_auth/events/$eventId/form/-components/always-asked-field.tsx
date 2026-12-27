import { Field, FieldLabel } from "@bmc/ui/components/field";
import { Input } from "@bmc/ui/components/input";
import { useId } from "react";

import { AlwaysAsked } from "./always-asked";

// A detail every guest gives, drawn as they see it. There is nothing to change.
export const AlwaysAskedField = ({
  label,
  placeholder,
}: {
  label: string;
  // The type of answer.
  placeholder: string;
}) => {
  const id = useId();

  return (
    <Field className="pointer-events-none">
      <div className="flex items-baseline gap-2">
        <FieldLabel className="text-base" htmlFor={id}>
          {label}
        </FieldLabel>
        <AlwaysAsked className="text-xs" />
      </div>
      {/* Only the input is inert, so screen readers still hear what is asked. */}
      <div inert>
        <Input
          className="bg-muted"
          id={id}
          placeholder={placeholder}
          type="text"
        />
      </div>
    </Field>
  );
};
