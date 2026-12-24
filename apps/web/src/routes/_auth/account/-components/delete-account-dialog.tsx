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
import { Field, FieldLabel } from "@bmc/ui/components/field";
import { Input } from "@bmc/ui/components/input";
import { Spinner } from "@bmc/ui/components/spinner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type { ChangeEvent, FormEvent } from "react";
import { useId, useState } from "react";
import { toast } from "sonner";

import { authAnswer } from "@/lib/auth-answer";
import { authClient } from "@/lib/auth-client";
import { errorMessage } from "@/lib/error-message";
import { isRefusal } from "@/lib/is-refusal";
import { forgetAccount } from "@/lib/session";
import { orpc } from "@/utils/orpc";

const normalised = (email: string): string => email.trim().toLowerCase();

export const DeleteAccountDialog = ({ email }: { email: string }) => {
  const id = useId();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");

  const changeOpen = (next: boolean) => {
    setOpen(next);
    setTyped("");
  };

  const remove = useMutation(
    orpc.account.delete.mutationOptions({
      onSuccess: async () => {
        // Only clears the cookie: the account is gone whether or not this works.
        await authAnswer(authClient.signOut());
        forgetAccount(queryClient);
        await navigate({ to: "/" });
        toast.success("Your account was deleted");
      },
      onError: (error) => {
        if (isRefusal(error, "PRECONDITION_FAILED")) {
          changeOpen(false);
          queryClient.setQueryData(
            orpc.account.deletion.queryKey(),
            (known) => known && { ...known, recentSignIn: false }
          );
          return;
        }

        toast.error(errorMessage(error, "Something went wrong. Try again."));

        // Another organiser has left one of the events since they were read.
        if (isRefusal(error, "CONFLICT")) {
          changeOpen(false);
          queryClient.invalidateQueries({
            queryKey: orpc.account.deletion.key(),
          });
        }
      },
    })
  );

  const matches = normalised(typed) === normalised(email);

  const handleType = (event: ChangeEvent<HTMLInputElement>) => {
    setTyped(event.target.value);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (matches && !remove.isPending) {
      remove.mutate({ email: typed });
    }
  };

  return (
    <AlertDialog onOpenChange={changeOpen} open={open}>
      <AlertDialogTrigger render={<Button variant="destructive" />}>
        Delete account
      </AlertDialogTrigger>
      <AlertDialogContent>
        <form className="grid gap-6" noValidate onSubmit={handleSubmit}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your account?</AlertDialogTitle>
            <AlertDialogDescription>
              This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Field>
            <FieldLabel className="break-all" htmlFor={id}>
              {`Type ${email} to confirm`}
            </FieldLabel>
            <Input
              autoCapitalize="none"
              autoComplete="off"
              className="h-10"
              id={id}
              onChange={handleType}
              spellCheck={false}
              value={typed}
            />
          </Field>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={!matches || remove.isPending}
              type="submit"
              variant="destructive"
            >
              {remove.isPending ? <Spinner /> : null}
              Delete account
            </AlertDialogAction>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
};
