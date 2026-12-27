import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { ImportPreview } from "../../-components/import-preview";
import { LinkForm } from "./link-form";

const COULD_NOT_READ = "We couldn't read that form.";

// One form's way in: its link pasted, read by the server, then previewed.
export const ImportMicrosoft = ({ eventId }: { eventId: string }) => {
  const navigate = useNavigate();
  const read = useMutation(
    orpc.form.readMicrosoft.mutationOptions({
      // Being offline is a failure to show, not a reason to wait.
      networkMode: "always",
    })
  );

  const back = async () => {
    await navigate({
      to: "/events/$eventId/form",
      params: { eventId },
      replace: true,
    });
  };

  const readLink = async (url: string) => {
    // The form shows the failure itself.
    await read.mutateAsync({ eventId, url }).catch(() => undefined);
  };

  if (read.isSuccess) {
    return (
      <ImportPreview
        eventId={eventId}
        form={read.data}
        onAdded={back}
        onChooseAnother={read.reset}
      />
    );
  }

  return (
    <LinkForm
      error={read.error ? errorMessage(read.error, COULD_NOT_READ) : null}
      eventId={eventId}
      onRead={readLink}
    />
  );
};
