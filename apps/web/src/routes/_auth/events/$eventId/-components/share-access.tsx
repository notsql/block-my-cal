import { EventAccess } from "@bmc/models/event";
import { Field, FieldLabel } from "@bmc/ui/components/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@bmc/ui/components/select";
import { useId } from "react";
import { toast } from "sonner";

import { ACCESS_CHOICES } from "@/components/event-settings/event-form-options";

import { allowedEmailsText } from "./allowed-emails-text";
import type { EventDetail } from "./event-detail";
import { failureMessage } from "./save-failure";
import { ShareLine } from "./share-line";
import { useFocusOnMount } from "./use-focus-on-mount";
import {
  changedSettings,
  useSettingsBeingSaved,
  useUpdateSettings,
} from "./use-update-settings";

// Who can book, saved as it is chosen, and whose emails can when that is anyone.
export const ShareAccess = ({
  event,
  onManageEmails,
  takesFocus,
}: {
  event: EventDetail;
  onManageEmails: () => void;
  // As the allowed emails were just left.
  takesFocus: boolean;
}) => {
  const id = useId();
  const update = useUpdateSettings(event);
  const beingSaved = useSettingsBeingSaved(event);
  // Each save sends every setting, so a second one would undo the first.
  const isSaving = beingSaved !== undefined;
  // The new choice shows at once; the event's own is back if it is refused.
  const access = isSaving ? beingSaved.access : event.access;
  const isOpen = access === EventAccess.Open;
  // Stands in for the emails' button, which goes if the event became invite-only meanwhile.
  const triggerRef = useFocusOnMount<HTMLButtonElement>(takesFocus && !isOpen);

  const handleChange = async (next: unknown) => {
    const picked = ACCESS_CHOICES.find(({ value }) => value === next);

    if (picked === undefined || picked.value === access) {
      return;
    }

    await update
      .mutateAsync(changedSettings(event, { access: picked.value }))
      .then(() => {
        toast.success("Changes saved");
      })
      .catch((error: Error) => {
        toast.error(failureMessage(error));
      });
  };

  return (
    <div className="flex flex-col gap-3">
      <Field data-disabled={isSaving}>
        <FieldLabel htmlFor={id}>Who can book</FieldLabel>
        <Select
          disabled={isSaving}
          items={ACCESS_CHOICES}
          onValueChange={handleChange}
          value={access}
        >
          <SelectTrigger className="w-full" id={id} ref={triggerRef}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ACCESS_CHOICES.map(({ label, value }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      {isOpen ? (
        <ShareLine
          action="Manage"
          name="Manage allowed emails"
          onOpen={onManageEmails}
          takesFocus={takesFocus}
          text={allowedEmailsText(event)}
        />
      ) : null}
    </div>
  );
};
