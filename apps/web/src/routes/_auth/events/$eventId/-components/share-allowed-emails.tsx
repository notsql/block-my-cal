import { eventSettingsShape } from "@bmc/models/event";
import { revalidateLogic } from "@tanstack/react-form";
import { z } from "zod";

import { allowedEmailsRule } from "@/components/event-settings/email-rules";
import {
  EMAIL_RULES_FIELDS,
  EmailRulesGroup,
} from "@/components/event-settings/email-rules-group";
import { useAppForm } from "@/components/form/use-app-form";

import { ShareDetail } from "./share-detail";
import type { ShareDetailProps } from "./share-views";
import { useSaveShareView } from "./use-save-share-view";

const allowedEmailsSchema = z.object({
  allowedEmails: allowedEmailsRule,
  verifyEmail: eventSettingsShape.verifyEmail,
});

export const ShareAllowedEmails = (props: ShareDetailProps) => {
  const { failure, isSaving, save } = useSaveShareView(props);
  const { allowedEmails, verifyEmail } = props.event;

  const form = useAppForm({
    defaultValues: { allowedEmails, verifyEmail },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: allowedEmailsSchema },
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
        title="Allowed emails"
      >
        <EmailRulesGroup fields={EMAIL_RULES_FIELDS} form={form} />
      </ShareDetail>
    </form.AppForm>
  );
};
