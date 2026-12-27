import { FieldError } from "@bmc/ui/components/field";

// What came of saving a draft.
export const SaveNews = ({
  email,
  error,
  isSaved,
}: {
  email: string;
  error: string | null;
  isSaved: boolean;
}) => (
  <>
    {/* Always on the page, so screen readers announce the text when it arrives. */}
    <p className="w-full text-sm text-pretty empty:sr-only" role="status">
      {isSaved
        ? `Saved. We've emailed you a link. Enter a code sent to ${email} to carry on, on any device.`
        : null}
    </p>
    {error === null ? null : (
      <FieldError className="w-full">{error}</FieldError>
    )}
  </>
);
