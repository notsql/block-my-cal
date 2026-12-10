import { buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { Link } from "@tanstack/react-router";

import { AuthMode } from "@/lib/auth-mode";

import { InviteCard } from "./invite-card";

export const SignedOutInvite = ({ token }: { token: string }) => {
  const redirect = `/invite/${token}`;

  return (
    <InviteCard
      description="An organiser has asked you to help run their event on Block My Cal. Use the email address this invitation was sent to."
      title="You're invited to an event"
    >
      <Link
        className={cn(buttonVariants(), "w-full")}
        search={{ mode: AuthMode.SignUp, redirect }}
        to="/login"
      >
        Create an account
      </Link>
      <Link
        className={cn(buttonVariants({ variant: "outline" }), "w-full")}
        search={{ mode: AuthMode.SignIn, redirect }}
        to="/login"
      >
        Sign in
      </Link>
    </InviteCard>
  );
};
