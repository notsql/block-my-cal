import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@bmc/ui/components/dialog";
import { Spinner } from "@bmc/ui/components/spinner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { oneDrivePickerQuery, setOneDrivePicker } from "@/lib/onedrive-sign-in";
import { orpc } from "@/utils/orpc";

import { linkWorkbook } from "./link-workbook";
import { OneDrivePicker } from "./onedrive-picker";

const COULD_NOT_CONNECT =
  "We couldn't connect that workbook. Try choosing it again.";

// Microsoft's picker over the event's connectors, open once the organiser is back from
// OneDrive's own sign-in. It fills a phone's screen.
export const WorkbookDialog = ({ eventId }: { eventId: string }) => {
  const queryClient = useQueryClient();
  const { data: session } = useQuery(oneDrivePickerQuery(eventId));

  const close = useCallback(() => {
    setOneDrivePicker(queryClient, eventId, null);
  }, [eventId, queryClient]);

  const link = useMutation({
    mutationFn: async (workbookId: string) => {
      await linkWorkbook(eventId, workbookId);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: orpc.connection.list.key(),
      });
      toast.success("Microsoft Excel connected");
      close();
    },
  });

  if (!session) {
    return null;
  }

  return (
    <Dialog onOpenChange={close} open>
      <DialogContent className="flex h-dvh max-w-full flex-col gap-0 overflow-hidden rounded-none p-0 sm:h-180 sm:max-h-dvh sm:max-w-5xl sm:rounded-xl">
        <DialogHeader className="py-6 pr-14 pl-5">
          <DialogTitle>Choose a workbook</DialogTitle>
          {link.error ? (
            <p className="text-destructive" role="alert">
              {errorMessage(link.error, COULD_NOT_CONNECT)}
            </p>
          ) : null}
        </DialogHeader>
        {link.isPending ? (
          <div className="text-muted-foreground flex flex-1 items-center justify-center gap-2 border-t">
            <Spinner />
            Connecting the workbook…
          </div>
        ) : (
          <OneDrivePicker
            onCancel={close}
            onPicked={link.mutate}
            pickerUrl={session.pickerUrl}
            token={session.token}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
