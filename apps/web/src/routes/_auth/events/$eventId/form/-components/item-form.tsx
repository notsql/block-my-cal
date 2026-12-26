import type { FormItemSettings, FormItemView } from "@bmc/models/form-item";
import { formItemSchema } from "@bmc/models/form-item";
import { Button } from "@bmc/ui/components/button";
import { FieldGroup } from "@bmc/ui/components/field";
import { revalidateLogic, useStore } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import type { FormEvent } from "react";
import { useEffect } from "react";

import {
  FIRST_PROBLEM,
  useFocusRequest,
} from "@/components/booking/use-focus-request";
import { FormAlert } from "@/components/form/form-alert";
import { useAppForm } from "@/components/form/use-app-form";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { editButtonId, ITEM_FORM_ID } from "./element-ids";
import {
  draftSchema,
  draftToSettings,
  emptyDraft,
  toDraft,
} from "./item-draft";
import { KindField } from "./kind-field";
import { isChoiceKind } from "./kind-labels";
import { OptionsField } from "./options-field";
import type { Builder } from "./use-form-builder";
import { useRefreshForm } from "./use-refresh-form";

const COULD_NOT_SAVE =
  "We couldn't save this. Check your connection and try again.";

const selectIsChoice = (state: { values: FormItemSettings }): boolean =>
  isChoiceKind(state.values.kind);

// Edits a question or section in its place, or adds a new one. Nothing is saved until Save.
export const ItemForm = ({
  afterId,
  builder,
  isSection = false,
  item,
  openerId,
}: {
  // What a new item goes after; left out for the end of the form.
  afterId?: string | null;
  builder: Builder;
  isSection?: boolean;
  // Left out for a new one.
  item?: FormItemView;
  // The button that opened this, which gets focus back if nothing is added.
  openerId: string;
}) => {
  const { close, eventId, setHasChanges } = builder;
  const refresh = useRefreshForm();
  const requestFocus = useFocusRequest();
  const create = useMutation(
    orpc.form.create.mutationOptions({ onSuccess: refresh })
  );
  const update = useMutation(
    orpc.form.update.mutationOptions({ onSuccess: refresh })
  );
  const { error, isPending } = item === undefined ? create : update;

  // Not called once this editor has gone, so a late answer cannot close another.
  const whenSaved = {
    onSuccess: ({ id }: FormItemView) => {
      close(editButtonId(id));
    },
  };

  const form = useAppForm({
    defaultValues: item === undefined ? emptyDraft(isSection) : toDraft(item),
    validationLogic: revalidateLogic(),
    validators: { onDynamic: draftSchema },
    onSubmit: ({ value }) => {
      const settings = formItemSchema.parse(draftToSettings(value));

      if (item === undefined) {
        create.mutate({ eventId, afterId, ...settings }, whenSaved);
        return;
      }

      update.mutate({ eventId, itemId: item.id, ...settings }, whenSaved);
    },
    onSubmitInvalid: () => {
      requestFocus(FIRST_PROBLEM);
    },
  });
  const hasChanges = useStore(form.store, (state) => !state.isDefaultValue);

  useEffect(() => {
    setHasChanges(hasChanges);

    return () => {
      setHasChanges(false);
    };
  }, [hasChanges, setHasChanges]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    form.handleSubmit();
  };
  const cancel = () => {
    close(openerId);
  };

  return (
    <form id={ITEM_FORM_ID} noValidate onSubmit={handleSubmit}>
      <FieldGroup className="gap-5">
        <form.AppField name="label">
          {(field) => (
            <field.TextField
              autoFocus
              label={isSection ? "Section title" : "Question"}
            />
          )}
        </form.AppField>
        {isSection ? null : (
          <>
            <form.AppField name="kind">
              {() => <KindField isFixed={(item?.answerCount ?? 0) > 0} />}
            </form.AppField>
            <form.Subscribe selector={selectIsChoice}>
              {(isChoice) =>
                isChoice ? (
                  <form.AppField name="options">
                    {() => <OptionsField />}
                  </form.AppField>
                ) : null
              }
            </form.Subscribe>
          </>
        )}
        <form.AppField name="description">
          {(field) => (
            <field.TextAreaField
              label={isSection ? "Description" : "Help text"}
            />
          )}
        </form.AppField>
        {isSection ? null : (
          <form.AppField name="required">
            {(field) => <field.SwitchField label="Required" />}
          </form.AppField>
        )}
        <FormAlert
          message={error === null ? null : errorMessage(error, COULD_NOT_SAVE)}
        />
        <div className="flex gap-2">
          <Button disabled={isPending} type="submit">
            {isPending ? "Saving…" : "Save"}
          </Button>
          <Button onClick={cancel} type="button" variant="ghost">
            Cancel
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
};
