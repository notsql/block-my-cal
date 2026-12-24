import type { LoginView } from "@bmc/models/account";
import { connectors } from "@bmc/models/connector";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@bmc/ui/components/alert-dialog";
import { Button } from "@bmc/ui/components/button";
import { Spinner } from "@bmc/ui/components/spinner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { isRefusal } from "@/lib/is-refusal";
import { orpc } from "@/utils/orpc";

export const UnlinkLogin = ({
  login,
  providerName,
}: {
  login: LoginView;
  providerName: string;
}) => {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const unlink = useMutation(
    orpc.account.unlink.mutationOptions({
      onSuccess: async () => {
        setOpen(false);
        toast.success(`${providerName} unlinked`);
        await Promise.all(
          [
            orpc.account.logins.key(),
            orpc.connection.list.key(),
            orpc.event.get.key(),
          ].map((queryKey) => queryClient.invalidateQueries({ queryKey }))
        );
      },
      onError: (error) => {
        if (isRefusal(error, "PRECONDITION_FAILED")) {
          setOpen(false);
          queryClient.setQueryData(
            orpc.account.logins.queryKey(),
            (known) => known && { ...known, recentSignIn: false }
          );
          return;
        }

        toast.error(errorMessage(error, "Something went wrong. Try again."));
      },
    })
  );

  const confirm = () => {
    unlink.mutate({ accountId: login.id });
  };

  return (
    <AlertDialog onOpenChange={setOpen} open={open}>
      <AlertDialogTrigger
        render={
          <Button
            aria-label={["Unlink", providerName, login.email]
              .filter(Boolean)
              .join(" ")}
            size="sm"
            variant="outline"
          />
        }
      >
        Unlink
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Unlink {providerName}?</AlertDialogTitle>
          <AlertDialogDescription>
            You won't be able to sign in with it any more.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {login.events.length === 0 ? null : (
          <div className="text-muted-foreground flex flex-col gap-2 text-sm">
            <p>These events will lose a connection:</p>
            <ul className="text-foreground max-h-48 list-disc overflow-y-auto pl-5">
              {login.events.map(({ connections, id, name }) => (
                <li className="break-words" key={id}>
                  {`${name}: ${connections.map((kind) => connectors[kind].title).join(", ")}`}
                </li>
              ))}
            </ul>
            <p>Meetings already in calendars stay there.</p>
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={unlink.isPending}
            onClick={confirm}
            variant="destructive"
          >
            {unlink.isPending ? <Spinner /> : null}
            Unlink
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
