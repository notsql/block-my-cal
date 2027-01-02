import { cn } from "@bmc/ui/lib/utils";

// Short enough to fit whole.
const SHORT_LENGTH = 24;
// Enough for most domains' endings, such as "@example.com".
const END_LENGTH = 12;

// An email at a limited width. A long one loses its middle, as its start says who it is and its
// end where they are from; hovering shows it whole.
export const EmailText = ({
  className,
  email,
}: {
  className?: string;
  email: string;
}) => {
  if (email.length <= SHORT_LENGTH) {
    return (
      <span className={cn("block max-w-56 truncate", className)} title={email}>
        {email}
      </span>
    );
  }

  return (
    <span className={cn("flex max-w-56 min-w-0", className)} title={email}>
      <span className="truncate">{email.slice(0, -END_LENGTH)}</span>
      <span className="shrink-0">{email.slice(-END_LENGTH)}</span>
    </span>
  );
};
