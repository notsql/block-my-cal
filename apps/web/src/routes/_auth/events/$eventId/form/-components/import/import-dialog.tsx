import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@bmc/ui/components/dialog";
import { cn } from "@bmc/ui/lib/utils";
import { useIsMutating } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";

import { DrivePicker } from "@/components/drive-picker/drive-picker";
import { LoadedPart } from "@/components/loaded-part";
import { MODAL_WIDTH } from "@/components/modal-width";
import { SmoothHeight } from "@/components/smooth-height";
import { orpc } from "@/utils/orpc";

import { useGoogleImport } from "./google/use-google-import";
import { ImportSource } from "./import-source";
import { importContentCode } from "./load-import-content";

const GOOGLE_FORM_TYPE = "application/vnd.google-apps.form";

// Another form's questions on their way in, over the event's form. It is open for as long as
// the address says so.
export const ImportDialog = ({
  eventId,
  source,
}: {
  eventId: string;
  source: ImportSource;
}) => {
  const navigate = useNavigate();
  const google = useGoogleImport(source === ImportSource.Google);
  const { pickerToken, read } = google;
  const isAdding =
    useIsMutating({ mutationKey: orpc.form.import.mutationKey() }) > 0;

  const close = useCallback(() => {
    navigate({
      to: "/events/$eventId/form",
      params: { eventId },
      replace: true,
      resetScroll: false,
    });
  }, [eventId, navigate]);

  const closeUnlessAdding = () => {
    if (!isAdding) {
      close();
    }
  };

  // Google's picker is a modal itself, which this dialog would keep clicks and focus from.
  if (pickerToken !== null) {
    const pick = (formId: string) => {
      read.mutate({ formId, token: pickerToken });
    };

    return (
      <DrivePicker
        mimeType={GOOGLE_FORM_TYPE}
        onCancel={close}
        onPicked={pick}
        title="Choose a form to import"
        token={pickerToken}
      />
    );
  }

  return (
    <Dialog onOpenChange={closeUnlessAdding} open>
      {/* A long form's preview needs scrolling. */}
      <DialogContent className={cn("max-h-dvh overflow-y-auto", MODAL_WIDTH)}>
        <SmoothHeight className="grid grid-cols-1 gap-6">
          <DialogHeader>
            <DialogTitle>Import questions</DialogTitle>
          </DialogHeader>
          <LoadedPart code={importContentCode} skeletonClass="h-80 w-full">
            {(ImportContent) => (
              <ImportContent
                eventId={eventId}
                google={google}
                onClose={close}
                source={source}
              />
            )}
          </LoadedPart>
        </SmoothHeight>
      </DialogContent>
    </Dialog>
  );
};
