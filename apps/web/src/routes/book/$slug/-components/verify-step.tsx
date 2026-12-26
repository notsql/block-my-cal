import { StepHeading } from "@/components/booking/step-heading";
import { CodeForm } from "@/components/form/code-form";
import type { AuthFailure } from "@/lib/auth-answer";
import { errorMessage } from "@/lib/error-message";
import { isRefusal } from "@/lib/is-refusal";
import { client } from "@/utils/orpc";

const COULD_NOT_CHECK = "We couldn't check your code. Try again.";
export const COULD_NOT_SEND = "We couldn't send your code. Try again.";

// In place of the details, once a code has gone to the address given there.
export const VerifyStep = ({
  email,
  onAlreadyBooked,
  onChangeEmail,
  onVerified,
  slug,
}: {
  email: string;
  onAlreadyBooked: (message: string) => void;
  onChangeEmail: () => void;
  onVerified: (proof: string) => void;
  slug: string;
}) => {
  const resend = async (): Promise<string | null> => {
    try {
      await client.guestBooking.sendCode({ slug, email });

      return null;
    } catch (error) {
      return errorMessage(error, COULD_NOT_SEND);
    }
  };

  const verify = async (code: string): Promise<AuthFailure | null> => {
    try {
      const { proof } = await client.guestBooking.verifyCode({
        slug,
        email,
        code,
      });
      onVerified(proof);

      return null;
    } catch (error) {
      const message = errorMessage(error, COULD_NOT_CHECK);

      if (isRefusal(error, "CONFLICT")) {
        onAlreadyBooked(message);
        return null;
      }

      return { message };
    }
  };

  return (
    <section aria-labelledby="verify-heading" className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <StepHeading id="verify-heading" step={1}>
          Check your email
        </StepHeading>
        <p className="text-muted-foreground text-sm text-pretty">
          We sent a code to{" "}
          <span className="text-foreground font-medium break-all">{email}</span>
          . It lasts 10 minutes.
        </p>
      </div>
      <div className="w-full max-w-sm">
        <CodeForm
          label="Confirm"
          onChangeEmail={onChangeEmail}
          onResend={resend}
          onSubmit={verify}
          pendingLabel="Checking…"
        />
      </div>
    </section>
  );
};
