import { eventSettingsShape } from "@bmc/models/event";
import { revalidateLogic } from "@tanstack/react-form";
import { z } from "zod";

import { DeadlineField } from "@/components/event-settings/deadline-field";
import { useAppForm } from "@/components/form/use-app-form";

import { eventToSettings } from "../settings/-components/event-to-settings";
import { ShareDetail } from "./share-detail";
import type { ShareDetailProps } from "./share-views";
import { useSaveShareView } from "./use-save-share-view";

const closingDateSchema = z.object({
  bulkDeadline: eventSettingsShape.bulkDeadline,
});

export const ShareClosingDate = (props: ShareDetailProps) => {
  const { failure, isSaving, save } = useSaveShareView(props);
  const { bulkDeadline } = eventToSettings(props.event);

  const form = useAppForm({
    defaultValues: { bulkDeadline },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: closingDateSchema },
    onSubmit: async ({ value }) => {
      await save(value);
    },
  });

  return (
    <form.AppForm>
      <ShareDetail
        failure={failure}
        isSaving={isSaving}
        onBack={props.onBack}
        title="Closing date"
      >
        <form.AppField name="bulkDeadline">
          {() => <DeadlineField />}
        </form.AppField>
      </ShareDetail>
    </form.AppForm>
  );
};
