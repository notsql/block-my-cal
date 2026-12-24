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

import { authAnswer, authErrorMessage } from "@/lib/auth-answer";
import { authClient } from "@/lib/auth-client";

import { DEVICES_KEY } from "./device-sessions";

const revokeOthers = async () => {
  const { error } = await authAnswer(authClient.revokeOtherSessions());

  if (error !== null) {
    throw new Error(authErrorMessage(error));
  }
};

export const SignOutOthers = () => {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const revoke = useMutation({
    mutationFn: revokeOthers,
    onSuccess: () => {
      setOpen(false);
      toast.success("Other devices signed out");
      queryClient.invalidateQueries({ queryKey: DEVICES_KEY });
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
  const confirm = () => {
    revoke.mutate();
  };

  return (
    <AlertDialog onOpenChange={setOpen} open={open}>
      <AlertDialogTrigger render={<Button variant="outline" />}>
        Sign out other devices
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Sign out other devices?</AlertDialogTitle>
          <AlertDialogDescription>
            You'll stay signed in here. Other devices can take up to 5 minutes
            to be signed out.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={revoke.isPending} onClick={confirm}>
            {revoke.isPending ? <Spinner /> : null}
            Sign out other devices
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
