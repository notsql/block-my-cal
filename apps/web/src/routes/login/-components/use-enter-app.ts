import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { hasName } from "@/lib/has-name";
import { nextPage } from "@/lib/next-page";
import { forgetAccount } from "@/lib/session";

// Takes somebody who has just signed in to where they were going, by way of their name if they
// have not given one.
export const useEnterApp = (redirect?: string) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return (user: { name: string }): void => {
    forgetAccount(queryClient);

    if (!hasName(user)) {
      navigate({ to: "/welcome", search: { redirect } });
      return;
    }

    navigate(nextPage(redirect));
  };
};
