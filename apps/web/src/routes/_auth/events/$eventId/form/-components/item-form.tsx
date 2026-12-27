import type { FormItemView } from "@bmc/models/form-item";
import { FormItemKind, formItemSchema } from "@bmc/models/form-item";
import { revalidateLogic } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import {
  FIRST_PROBLEM,
  useFocusRequest,
} from "@/components/booking/use-focus-request";
import { useAppForm } from "@/components/form/use-app-form";
import { orpc } from "@/utils/orpc";

import { AddExtraButton } from "./add-extra-button";
import { ANY_TEXT, CUSTOM } from "./answer-format";
import { EditorForm } from "./editor-form";
import { editButtonId, optionInputId } from "./element-ids";
import { FormatField } from "./format-field";
import type { ItemDraft } from "./item-draft";
import {
  draftSchema,
  draftToSettings,
  emptyDraft,
  toDraft,
} from "./item-draft";
import { KindField } from "./kind-field";
import { isChoiceKind } from "./kind-labels";
import { OptionsField } from "./options-field";
import { returnsFocus, SaveCause } from "./save-cause";
import { useExtra } from "./use-extra";
import type { Builder } from "./use-form-builder";
import { useRefreshForm } from "./use-refresh-form";

const REGEX_EXAMPLE = String.raw`[A-Z]\d{7}[A-Z]`;

const selectKind = (state: { values: ItemDraft }): FormItemKind =>
  state.values.kind;
const selectIsCustom = (state: { values: ItemDraft }): boolean =>
  state.values.format === CUSTOM;

// Edits a question or section in its place, or adds a new one.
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
  // The button that opened this, which gets focus back if nothing is saved.
  openerId: string;
}) => {
  const { close, eventId, setNews, startsAt, stay } = builder;
  const refresh = useRefreshForm();
  const requestFocus = useFocusRequest();
  const isNew = item === undefined;
  const addLabel = isSection ? "Add section" : "Add question";
  const saved = item === undefined ? emptyDraft(isSection) : toDraft(item);
  const format = useExtra(saved.format !== ANY_TEXT);
  const causeRef = useRef<SaveCause>(SaveCause.Enter);
  // Fails when offline, rather than waiting where the editor cannot be cancelled.
  const saveOptions = { networkMode: "always", onSuccess: refresh } as const;
  const create = useMutation(orpc.form.create.mutationOptions(saveOptions));
  const update = useMutation(orpc.form.update.mutationOptions(saveOptions));
  const { error, isPending } = item === undefined ? create : update;

  // Only as the editor opens, as options come and go with the type. The title has focus until
  // then, and keeps it if the option has gone meanwhile.
  useEffect(() => {
    if (typeof startsAt !== "number") {
      return;
    }

    const input = document.querySelector<HTMLInputElement>(
      `#${optionInputId(startsAt)}`
    );

    input?.focus();
    input?.setSelectionRange(input.value.length, input.value.length);
  }, [startsAt]);

  // Not called once this editor has gone, so a late answer cannot close another.
  const whenAnswered = {
    onError: stay,
    onSuccess: ({ id }: FormItemView) => {
      setNews("Saved");
      close(returnsFocus(causeRef.current) ? editButtonId(id) : undefined);
    },
  };

  const form = useAppForm({
    defaultValues: saved,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: draftSchema },
    onSubmit: async ({ value }) => {
      const settings = formItemSchema.parse(draftToSettings(value));
      // Cleared so that screen readers hear of each save.
      setNews("");

      if (item === undefined) {
        await create.mutateAsync(
          { eventId, afterId, ...settings },
          whenAnswered
        );
        return;
      }

      await update.mutateAsync(
        { eventId, itemId: item.id, ...settings },
        whenAnswered
      );
    },
    onSubmitInvalid: () => {
      if (stay() || causeRef.current !== SaveCause.MovedOn) {
        requestFocus(FIRST_PROBLEM);
      }
    },
  });

  // Only a short answer has a format, so it goes with the type.
  const dropFormat = ({ value }: { value: FormItemKind }) => {
    if (value !== FormItemKind.ShortText) {
      form.setFieldValue("format", ANY_TEXT);
      form.setFieldValue("regex", "");
      form.setFieldValue("patternMessage", "");
      format.hide();
    }
  };

  return (
    <EditorForm
      addLabel={isNew ? addLabel : undefined}
      builder={builder}
      causeRef={causeRef}
      error={error}
      form={form}
      isPending={isPending}
      openerId={openerId}
    >
      {isSection ? (
        <div className="flex flex-col gap-1">
          <form.AppField name="label">
            {(field) => (
              <field.TextField
                autoFocus={startsAt !== "subtext"}
                inputClassName="border-input text-lg font-semibold md:text-lg"
                isInline
                label="Section title"
                placeholder="Section title"
              />
            )}
          </form.AppField>
          <form.AppField name="description">
            {(field) => (
              <field.RichTextField
                autoFocus={startsAt === "subtext"}
                inputClassName="text-muted-foreground"
                label="Description"
                placeholder="Description (optional)"
              />
            )}
          </form.AppField>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-6">
            <div className="flex min-w-0 flex-col gap-1 sm:flex-1">
              <form.AppField name="label">
                {(field) => (
                  <field.TextField
                    autoFocus={startsAt !== "subtext"}
                    inputClassName="border-input font-medium md:text-base"
                    isInline
                    label="Question"
                    placeholder="Question"
                  />
                )}
              </form.AppField>
              <form.AppField name="description">
                {(field) => (
                  <field.TextAreaField
                    autoFocus={startsAt === "subtext"}
                    inputClassName="text-muted-foreground"
                    isInline
                    label="Help text"
                    placeholder="Help text (optional)"
                  />
                )}
              </form.AppField>
            </div>
            <div className="flex items-start gap-4">
              <div className="min-w-0 flex-1 sm:w-44 sm:flex-none">
                <form.AppField listeners={{ onChange: dropFormat }} name="kind">
                  {() => <KindField isFixed={(item?.answerCount ?? 0) > 0} />}
                </form.AppField>
              </div>
              {/* As tall as the type, to line up with it. */}
              <div className="flex h-9 shrink-0 items-center">
                <form.AppField name="required">
                  {(field) => <field.SwitchField isCompact label="Required" />}
                </form.AppField>
              </div>
            </div>
          </div>
          <form.Subscribe selector={selectKind}>
            {(kind) =>
              isChoiceKind(kind) ? (
                <>
                  <form.AppField name="options">
                    {() => (
                      <OptionsField
                        isSingleChoice={kind === FormItemKind.SingleChoice}
                      />
                    )}
                  </form.AppField>
                  <form.AppField name="allowOther">
                    {(field) => (
                      <field.SwitchField
                        description={
                          'Adds an "Other" option with room to type.'
                        }
                        label="Let guests write their own answer"
                      />
                    )}
                  </form.AppField>
                </>
              ) : null
            }
          </form.Subscribe>
          {format.isShown ? (
            <div className="grid items-start gap-5 sm:grid-cols-2">
              <form.AppField name="format">
                {() => <FormatField autoFocus={format.takesFocus} />}
              </form.AppField>
              <form.Subscribe selector={selectIsCustom}>
                {(isCustom) =>
                  isCustom ? (
                    <div className="flex flex-col gap-5">
                      <form.AppField name="regex">
                        {(field) => (
                          <field.TextField
                            description="The whole answer must match."
                            label="Regex"
                            placeholder={REGEX_EXAMPLE}
                          />
                        )}
                      </form.AppField>
                      <form.AppField name="patternMessage">
                        {(field) => (
                          <field.TextField
                            description="Optional. Guests see this when their answer doesn't match."
                            label="Error message"
                          />
                        )}
                      </form.AppField>
                    </div>
                  ) : null
                }
              </form.Subscribe>
            </div>
          ) : (
            <form.Subscribe selector={selectKind}>
              {(kind) =>
                kind === FormItemKind.ShortText ? (
                  <div className="-ml-2.5 flex">
                    <AddExtraButton
                      label="Answer format"
                      name="Add answer format"
                      onAdd={format.show}
                    />
                  </div>
                ) : null
              }
            </form.Subscribe>
          )}
        </>
      )}
    </EditorForm>
  );
};
