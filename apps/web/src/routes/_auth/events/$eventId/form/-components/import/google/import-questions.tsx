import { SlideFrom } from "@/components/slide-from";
import { StepSlide } from "@/components/step-slide";

import { ImportPreview } from "../import-preview";
import { ReadingForm } from "../reading-form";
import { Working } from "../working";
import { ConnectGoogle } from "./connect-google";
import { FormAccessError } from "./google-form";
import { ReadFailed } from "./read-failed";
import type { GoogleImport } from "./use-google-import";

// What the dialog shows around Google's picker, which has the page to itself.
export const ImportQuestions = ({
  eventId,
  google,
  onClose,
}: {
  eventId: string;
  google: GoogleImport;
  onClose: () => void;
}) => {
  const { chooseAnother, isOpening, read } = google;

  if (isOpening) {
    return <Working message="Opening Google Drive…" />;
  }

  if (read.isIdle) {
    return <ConnectGoogle eventId={eventId} />;
  }

  if (read.isPending) {
    return <ReadingForm />;
  }

  if (read.error instanceof FormAccessError) {
    return <ConnectGoogle eventId={eventId} refused />;
  }

  if (read.isError) {
    const retry = () => {
      read.mutate(read.variables);
    };

    return <ReadFailed onChooseAnother={chooseAnother} onRetry={retry} />;
  }

  return (
    <StepSlide from={SlideFrom.End}>
      <ImportPreview
        eventId={eventId}
        form={read.data}
        onAdded={onClose}
        onCancel={onClose}
        onChooseAnother={chooseAnother}
      />
    </StepSlide>
  );
};
