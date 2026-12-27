import { formMessageSchema } from "@bmc/models/event";
import { revalidateLogic } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { z } from "zod";

import {
  FIRST_PROBLEM,
  useFocusRequest,
} from "@/components/booking/use-focus-request";
import { useAppForm } from "@/components/form/use-app-form";
import { orpc } from "@/utils/orpc";

import { EditorForm } from "./editor-form";
import { MESSAGE_ID } from "./element-ids";
import { returnsFocus, SaveCause } from "./save-cause";
import type { Builder } from "./use-form-builder";

const messageSchema = z.object({ message: formMessageSchema });

// Edits the message at the top of the form in its place. Saving it empty removes it.
export const MessageForm = ({
  builder,
  message,
}: {
  builder: Builder;
  message: string;
}) => {
  const { close, eventId, setNews, stay } = builder;
  const queryClient = useQueryClient();
  const requestFocus = useFocusRequest();
  const causeRef = useRef<SaveCause>(SaveCause.Enter);
  const save = useMutation(
    orpc.form.setMessage.mutationOptions({
      // Fails when offline, rather than waiting where the editor cannot be cancelled.
      networkMode: "always",
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey: orpc.event.get.key({ input: { eventId } }),
        });
      },
    })
  );

  const form = useAppForm({
    defaultValues: { message },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: messageSchema },
    onSubmit: async ({ value }) => {
      // Cleared so that screen readers hear of each save.
      setNews("");

      // Not called once this editor has gone, so a late answer cannot close another.
      await save.mutateAsync(
        { eventId, message: value.message },
        {
          onError: stay,
          onSuccess: () => {
            setNews("Saved");
            close(returnsFocus(causeRef.current) ? MESSAGE_ID : undefined);
          },
        }
      );
    },
    onSubmitInvalid: () => {
      if (stay() || causeRef.current !== SaveCause.MovedOn) {
        requestFocus(FIRST_PROBLEM);
      }
    },
  });

  return (
    <EditorForm
      builder={builder}
      causeRef={causeRef}
      error={save.error}
      form={form}
      isPending={save.isPending}
      openerId={MESSAGE_ID}
    >
      <form.AppField name="message">
        {(field) => (
          <field.TextAreaField
            autoFocus
            description="Guests see this before they start. You can use **bold**, *italic*, - lists and [links](https://example.com)."
            inputClassName="border-input md:text-base"
            isInline
            label="Message"
            placeholder="Message"
          />
        )}
      </form.AppField>
    </EditorForm>
  );
};
