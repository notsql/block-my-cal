import { useMutation } from "@tanstack/react-query";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { ImportPreview } from "./import-preview";
import { LinkForm } from "./link-form";

const COULD_NOT_READ = "We couldn't read that form.";

// One form's way in: its link pasted, read by the server, then previewed.
export const ImportLink = ({
  eventId,
  onClose,
}: {
  eventId: string;
  onClose: () => void;
}) => {
  const read = useMutation(
    orpc.form.readLink.mutationOptions({
      // Being offline is a failure to show, not a reason to wait.
      networkMode: "always",
    })
  );

  const readLink = async (url: string) => {
    // The form shows the failure itself.
    await read.mutateAsync({ eventId, url }).catch(() => undefined);
  };

  if (read.isSuccess) {
    return (
      <ImportPreview
        eventId={eventId}
        form={read.data}
        onAdded={onClose}
        onCancel={onClose}
        onChooseAnother={read.reset}
      />
    );
  }

  return (
    <LinkForm
      error={read.error ? errorMessage(read.error, COULD_NOT_READ) : null}
      eventId={eventId}
      onCancel={onClose}
      onRead={readLink}
    />
  );
};
