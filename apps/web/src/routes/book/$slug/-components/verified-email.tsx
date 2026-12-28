import { Field, FieldTitle } from "@bmc/ui/components/field";
import { CheckIcon } from "lucide-react";
import { useId } from "react";

import { ChangeEmailButton } from "./change-email-button";

// Stands where the email's input was: a verified address is changed only by starting over.
export const VerifiedEmail = ({
  email,
  onChangeEmail,
}: {
  email: string;
  onChangeEmail: () => void;
}) => {
  const labelId = useId();

  return (
    <Field aria-labelledby={labelId}>
      <FieldTitle className="text-base" id={labelId}>
        Email
      </FieldTitle>
      <div className="flex items-baseline justify-between gap-4 text-base md:text-sm">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <span className="min-w-0 wrap-anywhere">{email}</span>
          <span className="text-muted-foreground flex items-center gap-1 text-sm">
            <CheckIcon aria-hidden="true" className="size-4" />
            <span>Verified</span>
          </span>
        </div>
        <ChangeEmailButton onClick={onChangeEmail} />
      </div>
    </Field>
  );
};
