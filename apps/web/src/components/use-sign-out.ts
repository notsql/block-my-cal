import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { authAnswer, authErrorMessage } from "@/lib/auth-answer";
import { authClient } from "@/lib/auth-client";
import { forgetAccount } from "@/lib/session";

// Signs out, forgets the account, then runs `onSignedOut`. A failure only shows why.
export const useSignOut = (onSignedOut: () => void) => {
  const queryClient = useQueryClient();

  return async (): Promise<void> => {
    const { error } = await authAnswer(authClient.signOut());

    if (error !== null) {
      toast.error(authErrorMessage(error));
      return;
    }

    forgetAccount(queryClient);
    onSignedOut();
  };
};
