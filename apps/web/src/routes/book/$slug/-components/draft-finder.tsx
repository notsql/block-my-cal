import { Button } from "@bmc/ui/components/button";
import { FieldError } from "@bmc/ui/components/field";
import { useStore } from "@tanstack/react-form";
import { z } from "zod";

import { useAppForm } from "@/components/form/use-app-form";
import { errorMessage } from "@/lib/error-message";

import { COULD_NOT_SEND } from "./booking-copy";
import { emailRule } from "./booking-details";
import { CodeBox } from "./code-box";
import type { EmailCode } from "./use-email-code";
import { CodePurpose, isSameAddress } from "./use-email-code";

const finderSchema = z.object({ draftEmail: emailRule });

// Asks whose draft it is, then for the code sent there.
export const DraftFinder = ({
  email,
  emailCode,
  error,
  onError,
}: {
  email: string;
  emailCode: EmailCode;
  error: string | null;
  onError: (message: string | null) => void;
}) => {
  const { request } = emailCode;
  const asked = request?.purpose === CodePurpose.ContinueDraft ? request : null;

  const form = useAppForm({
    defaultValues: { draftEmail: email },
    validators: { onSubmit: finderSchema },
    onSubmit: async ({ formApi, value }) => {
      const wanted = {
        email: value.draftEmail.trim(),
        purpose: CodePurpose.ContinueDraft,
      };
      onError(null);

      try {
        await emailCode.send(wanted);

        // It may have been edited while the code was on its way.
        if (isSameAddress(formApi.getFieldValue("draftEmail"), wanted.email)) {
          emailCode.open(wanted);
        }
      } catch (failure) {
        onError(errorMessage(failure, COULD_NOT_SEND));
      }
    },
  });
  const sending = useStore(form.store, (state) => state.isSubmitting);

  const send = () => {
    if (!sending) {
      form.handleSubmit();
    }
  };

  // What was said, and any code sent, was for the address before.
  const forgetAsked = () => {
    onError(null);

    if (asked !== null) {
      emailCode.close();
    }
  };

  const refuse = (message: string) => {
    onError(message);
    emailCode.close();
  };

  return (
    <>
      <div className="flex w-full max-w-sm flex-col gap-2">
        <form.AppField listeners={{ onChange: forgetAsked }} name="draftEmail">
          {(field) => (
            <field.TextField
              autoComplete="email"
              autoFocus
              inputMode="email"
              label="Email for your draft"
              onEnter={send}
              placeholder="name@example.com"
              type="email"
            />
          )}
        </form.AppField>
        {error === null ? null : <FieldError>{error}</FieldError>}
      </div>
      {asked === null ? (
        <div>
          <Button
            disabled={sending}
            onClick={send}
            type="button"
            variant="outline"
          >
            {sending ? "Sending code…" : "Send code"}
          </Button>
        </div>
      ) : (
        <CodeBox
          emailCode={emailCode}
          onAlreadyBooked={refuse}
          request={asked}
        />
      )}
    </>
  );
};
