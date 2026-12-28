import { Checkbox } from "@bmc/ui/components/checkbox";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@bmc/ui/components/field";
import { useId } from "react";

import { FormMessage } from "@/components/booking/form-message";

export const PreviewMessage = ({
  checked,
  message,
  onCheckedChange,
  replaces,
}: {
  checked: boolean;
  message: string;
  onCheckedChange: (checked: boolean) => void;
  // The event has a message already, or may have.
  replaces: boolean;
}) => {
  const id = useId();
  const warningId = `${id}-warning`;
  const textId = `${id}-text`;

  return (
    <li className="px-5 py-4">
      <Field orientation="horizontal">
        <Checkbox
          aria-describedby={replaces ? `${warningId} ${textId}` : textId}
          checked={checked}
          id={id}
          onCheckedChange={onCheckedChange}
        />
        <FieldContent className="min-w-0">
          <FieldLabel htmlFor={id}>Event description</FieldLabel>
          {replaces ? (
            <FieldDescription id={warningId}>
              This replaces your current description.
            </FieldDescription>
          ) : null}
          {/* Screen readers skip what is inert, so they get the text from here. */}
          <div hidden id={textId}>
            <FormMessage message={message} />
          </div>
          {/* Its links are only for guests. */}
          <div inert>
            <FormMessage message={message} />
          </div>
        </FieldContent>
      </Field>
    </li>
  );
};
