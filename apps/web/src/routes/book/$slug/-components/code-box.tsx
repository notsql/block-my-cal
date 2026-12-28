import { Button } from "@bmc/ui/components/button";

import { FormAlert } from "@/components/form/form-alert";
import { useCodeEntry } from "@/components/form/use-code-entry";
import type { AuthFailure } from "@/lib/auth-answer";
import { errorMessage } from "@/lib/error-message";
import { isRefusal } from "@/lib/is-refusal";

import { COULD_NOT_CHECK, COULD_NOT_SEND } from "./booking-copy";
import type { EmailCode } from "./use-email-code";

// Asks for the code just emailed, within the booking's form: it is no form itself, as a browser
// drops one inside another.
export const CodeBox = ({
  email,
  emailCode,
  onAlreadyBooked,
  onVerified,
}: {
  // Where the code was sent.
  email: string;
  emailCode: EmailCode;
  onAlreadyBooked: (message: string) => void;
  onVerified: () => void;
}) => {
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
      await emailCode.verify(email, code);
      onVerified();

      return null;
    } catch (failure) {
      const message = errorMessage(failure, COULD_NOT_CHECK);

      if (isRefusal(failure, "CONFLICT")) {
        onAlreadyBooked(message);
        return null;
      }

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

  return (
    <section
      aria-label="Verify your email"
      className="flex flex-col gap-4 rounded-xl border p-4"
    >
      <p className="text-muted-foreground text-sm text-pretty">
        We sent a code to{" "}
        <span className="text-foreground font-medium break-all">{email}</span>.
        It lasts 10 minutes.
      </p>
      <div className="w-full max-w-sm">
        <form.AppField name="code">
          {(field) => (
            <field.TextField
              autoComplete="one-time-code"
              autoFocus
              // Clear of the bar at the foot of the times.
              inputClassName="scroll-mb-40"
              inputMode="numeric"
              label="Code"
              onEnter={verify}
            />
          )}
        </form.AppField>
      </div>
      <FormAlert message={error} />
      <div className="flex flex-wrap gap-3">
        <Button disabled={busy} onClick={verify} type="button">
          {isSubmitting ? "Checking…" : "Verify and continue"}
        </Button>
        <Button
          disabled={busy}
          onClick={resend}
          type="button"
          variant="outline"
        >
          Send a new code
        </Button>
      </div>
      {/* Always on the page, so screen readers announce the text when it arrives. */}
      <p className="text-muted-foreground text-sm empty:sr-only" role="status">
        {resent ? "We sent a new code." : null}
      </p>
    </section>
  );
};
