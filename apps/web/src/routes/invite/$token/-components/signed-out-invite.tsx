import { buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import { MessageCard } from "@/components/message-card";

export const SignedOutInvite = ({ token }: { token: string }) => (
  <MessageCard
    description="An organiser has asked you to help run their event on notcal. Use the email address this invitation was sent to."
    title="You're invited to an event"
  >
    <Link
      className={cn(buttonVariants(), "w-full")}
      search={{ redirect: `/invite/${token}` }}
      to="/login"
    >
      Continue
    </Link>
  </MessageCard>
);
