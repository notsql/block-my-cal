import { Button } from "@bmc/ui/components/button";
import { useRouter } from "@tanstack/react-router";

import { AuthFrame } from "@/components/auth-frame";
import { HomeLink } from "@/components/home-link";
import { MessageCard } from "@/components/message-card";

// The raw error stays out of sight: it means nothing to the visitor and may leak internals.
export const ErrorPage = () => {
  const router = useRouter();

  // Resetting the boundary alone re-throws a failed load; invalidating runs it again.
  const retry = () => {
    router.invalidate();
  };

  return (
    <AuthFrame>
      <MessageCard
        description="Try again. If it keeps happening, reload the page."
        title="Something went wrong"
      >
        <Button className="w-full" onClick={retry}>
          Try again
        </Button>
        <HomeLink variant="ghost" />
      </MessageCard>
    </AuthFrame>
  );
};
