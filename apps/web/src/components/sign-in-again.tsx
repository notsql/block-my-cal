import { Button } from "@bmc/ui/components/button";
import { useNavigate } from "@tanstack/react-router";

import { useSignOut } from "@/components/use-sign-out";

// For what the server allows only soon after signing in. Comes back to `page` afterwards.
export const SignInAgain = ({ page }: { page: "/account" | "/settings" }) => {
  const navigate = useNavigate();
  const signOut = useSignOut(() => {
    navigate({ to: "/login", search: { redirect: page } });
  });

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-muted-foreground text-sm">Sign in again to do this.</p>
      <Button onClick={signOut} type="button" variant="outline">
        Sign in again
      </Button>
    </div>
  );
};
