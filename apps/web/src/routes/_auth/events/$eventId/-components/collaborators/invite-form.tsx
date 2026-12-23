import { MemberRole } from "@bmc/models/event-member";
import { Alert, AlertDescription } from "@bmc/ui/components/alert";
import type { FormEvent } from "react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { useAppForm } from "@/components/form/use-app-form";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";
import { useRefreshPeople } from "../use-refresh-people";
import { emailListSchema, parseEmailList } from "./email-list";
import { RoleSelect } from "./role-select";

const COULD_NOT_INVITE = "We couldn't send this invite.";

const plural = new Intl.PluralRules("en-GB");

const sentMessage = (count: number): string =>
  plural.select(count) === "one"
    ? "Invite sent"
    : `Invites sent to ${count} people`;

const inviteSchema = z.object({
  emails: emailListSchema,
  role: z.enum(MemberRole),
});

interface Failure {
  email: string;
  message: string;
}

const defaultValues: z.infer<typeof inviteSchema> = {
  emails: "",
  role: MemberRole.Host,
};

// One invite per address, so one refusal never blocks the rest.
export const InviteForm = ({
  canInviteOrganisers,
  eventId,
  onSent,
}: {
  // False for a host, whose invites always go out as a host.
  canInviteOrganisers: boolean;
  eventId: string;
  onSent?: () => void;
}) => {
  const refresh = useRefreshPeople();
  const [failures, setFailures] = useState<Failure[]>([]);

  const form = useAppForm({
    defaultValues,
    validators: { onSubmit: inviteSchema },
    onSubmit: async ({ value, formApi }) => {
      const role = canInviteOrganisers ? value.role : MemberRole.Host;
      const emails = parseEmailList(value.emails);
      const results = await Promise.allSettled(
        emails.map((address) =>
          orpc.eventMember.invite.call({
            eventId,
            email: address,
            role,
          })
        )
      );
      const failed = results.flatMap((result, index): Failure[] =>
        result.status === "rejected"
          ? [
              {
                email: emails[index] ?? "",
                message: errorMessage(result.reason, COULD_NOT_INVITE),
              },
            ]
          : []
      );
      const sent = emails.length - failed.length;

      setFailures(failed);
      formApi.setFieldValue(
        "emails",
        failed.map((failure) => failure.email).join("\n")
      );

      if (sent === 0) {
        return;
      }

      toast.success(sentMessage(sent));
      await refresh();

      if (failed.length === 0) {
        onSent?.();
      }
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    form.handleSubmit();
  };

  return (
    <form className="flex flex-col gap-5" noValidate onSubmit={handleSubmit}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <form.AppField name="emails">
            {(field) => (
              <field.TextAreaField
                description="Paste several at once, separated by commas or new lines."
                label="Email addresses"
              />
            )}
          </form.AppField>
        </div>
        {canInviteOrganisers ? (
          <div className="w-36 shrink-0">
            <form.AppField name="role">{() => <RoleSelect />}</form.AppField>
          </div>
        ) : null}
      </div>
      {failures.length === 0 ? null : (
        <Alert variant="destructive">
          <AlertDescription>
            <ul>
              {failures.map((failure) => (
                <li key={failure.email}>
                  {failure.email}: {failure.message}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
      <div className="flex justify-end">
        <form.AppForm>
          <form.SubmitButton label="Send invites" pendingLabel="Sending…" />
        </form.AppForm>
      </div>
    </form>
  );
};
