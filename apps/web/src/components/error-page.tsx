import { Button } from "@bmc/ui/components/button";
import type { ErrorComponentProps } from "@tanstack/react-router";

import { AuthFrame } from "@/components/auth-frame";
import { HomeLink } from "@/components/home-link";
import { MessageCard } from "@/components/message-card";

// The raw error stays out of sight: it means nothing to the visitor and may leak internals.
export const ErrorPage = ({ reset }: ErrorComponentProps) => (
  <AuthFrame>
    <MessageCard
      description="Try again. If it keeps happening, reload the page."
      title="Something went wrong"
    >
      <Button className="w-full" onClick={reset}>
        Try again
      </Button>
      <HomeLink variant="ghost" />
    </MessageCard>
  </AuthFrame>
);
