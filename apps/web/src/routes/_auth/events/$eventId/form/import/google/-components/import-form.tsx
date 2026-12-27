import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";

import { DrivePicker } from "@/components/drive-picker/drive-picker";

import { ImportPreview } from "../../-components/import-preview";
import { Working } from "../../-components/working";
import { ConnectGoogle } from "./connect-google";
import { FormAccessError, readGoogleForm } from "./google-form";
import { ReadFailed } from "./read-failed";

const GOOGLE_FORM_TYPE = "application/vnd.google-apps.form";

// One form's way in: picked in Google's picker, read, then previewed.
export const ImportForm = ({
  eventId,
  onChooseAnother,
  token,
}: {
  eventId: string;
  onChooseAnother: () => void;
  token: string;
}) => {
  const navigate = useNavigate();
  const read = useMutation({
    mutationFn: async (formId: string) => await readGoogleForm(formId, token),
    // Being offline is a failure to show, not a reason to wait.
    networkMode: "always",
  });

  const back = useCallback(async () => {
    await navigate({
      to: "/events/$eventId/form",
      params: { eventId },
      replace: true,
    });
  }, [eventId, navigate]);

  const cancelled = useCallback(() => {
    back().catch(() => undefined);
  }, [back]);

  if (read.isIdle) {
    return (
      <>
        <p className="text-muted-foreground text-sm">
          Choose a form in the Google window. You can check its questions before
          any are added.
        </p>
        <DrivePicker
          mimeType={GOOGLE_FORM_TYPE}
          onCancel={cancelled}
          onPicked={read.mutate}
          title="Choose a form to import"
          token={token}
        />
      </>
    );
  }

  if (read.isPending) {
    return <Working message="Reading the form…" />;
  }

  if (read.error instanceof FormAccessError) {
    return <ConnectGoogle eventId={eventId} refused />;
  }

  if (read.isError) {
    const retry = () => {
      read.mutate(read.variables);
    };

    return <ReadFailed onChooseAnother={onChooseAnother} onRetry={retry} />;
  }

  return (
    <ImportPreview
      eventId={eventId}
      form={read.data}
      onAdded={back}
      onChooseAnother={onChooseAnother}
    />
  );
};
