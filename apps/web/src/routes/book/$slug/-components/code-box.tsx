import { FieldError } from "@bmc/ui/components/field";
import { useNavigate } from "@tanstack/react-router";
import { LinkButton } from "@/components/booking/link-button";
import { StepHeading } from "@/components/booking/step-heading";
import { useCodeEntry } from "@/components/form/use-code-entry";
import type { AuthFailure } from "@/lib/auth-answer";
import { errorMessage } from "@/lib/error-message";
import { isRefusal } from "@/lib/is-refusal";
import { COULD_NOT_CHECK, COULD_NOT_SEND } from "./booking-copy";
import { ChangeEmailButton } from "./change-email-button";
import type { EmailCode } from "./use-email-code";

// The details step while a code is awaited, asking for that alone. It is no form itself, as a
// browser drops one inside the booking's.
export const CodeBox = ({
  email,
  emailCode,
  onAlreadyBooked,
  onChangeEmail,
  onVerified,
}: {
  // Where the code was sent.
  email: string;
  emailCode: EmailCode;
  onAlreadyBooked: (message: string) => void;
  onChangeEmail: () => void;
  onVerified: () => void;
}) => {
  const navigate = useNavigate();

  const sendAgain = async (): Promise<string | null> => {
    try {
      await emailCode.send(email);

      return null;
    } catch (failure) {
      return errorMessage(failure, COULD_NOT_SEND);
    }
  };

  const check = async (code: string): Promise<AuthFailure | null> => {
    try {
      const verified = await emailCode.verify(email, code);

      if (verified === null) {
        return null;
      }

      if (verified.bookingToken !== null) {
        await navigate({
          to: "/g/$token",
          params: { token: verified.bookingToken },
          replace: true,
        });

        return null;
      }

      onVerified();

      return null;
    } catch (failure) {
      const message = errorMessage(failure, COULD_NOT_CHECK);

      if (isRefusal(failure, "CONFLICT")) {
        onAlreadyBooked(message);
        return null;
      }

      // Ready for another code.
      form.setFieldValue("code", "");

      return { message };
    }
  };

  const { error, form, isSubmitting, resend, resending, resent } = useCodeEntry(
    { onResend: sendAgain, onSubmit: check }
  );
  const busy = isSubmitting || resending;

  const verify = () => {
    if (!busy) {
      form.handleSubmit();
    }
  };

  const startOver = () => {
    form.setFieldValue("code", "");
    resend();
  };

  return (
    <section aria-labelledby="details-heading" className="flex flex-col gap-8">
      <div className="flex flex-col gap-1">
        <StepHeading focusable id="details-heading" step={1}>
          Check your email
        </StepHeading>
        <p className="text-muted-foreground text-sm wrap-anywhere">
          We sent a code to{" "}
          <span className="text-foreground font-medium">{email}</span>{" "}
          <ChangeEmailButton onClick={onChangeEmail} />
        </p>
      </div>
      <div className="flex flex-col gap-4">
        <form.AppField name="code">
          {(field) => (
            <field.CodeField
              isDisabled={busy}
              label="Code"
              onComplete={verify}
            />
          )}
        </form.AppField>
        <FieldError>{error}</FieldError>
      </div>
      <div className="text-muted-foreground flex flex-col gap-1 text-sm">
        <p>
          Didn't get it?{" "}
          <LinkButton
            disabled={busy}
            label="Send a new code"
            onClick={startOver}
          />
        </p>
        <p>Each code lasts 10 minutes.</p>
        {/* Always on the page, so screen readers announce the text when it arrives. */}
        <p className="empty:sr-only" role="status">
          {resent ? "We sent a new code." : null}
        </p>
      </div>
    </section>
  );
};
