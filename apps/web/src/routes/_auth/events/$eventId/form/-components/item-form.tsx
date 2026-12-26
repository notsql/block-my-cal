import type { FormItemView } from "@bmc/models/form-item";
import { FormItemKind, formItemSchema } from "@bmc/models/form-item";
import { Button } from "@bmc/ui/components/button";
import { FieldGroup } from "@bmc/ui/components/field";
import { revalidateLogic } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import { useBlocker } from "@tanstack/react-router";
import type { FormEvent, KeyboardEvent } from "react";
import { useRef } from "react";

import {
  FIRST_PROBLEM,
  useFocusRequest,
} from "@/components/booking/use-focus-request";
import { FormAlert } from "@/components/form/form-alert";
import { useAppForm } from "@/components/form/use-app-form";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { UnsavedChangesDialog } from "../../-components/unsaved-changes-dialog";
import { AddExtraButton } from "./add-extra-button";
import { ANY_TEXT, CUSTOM } from "./answer-format";
import { editButtonId, ITEM_FORM_ID } from "./element-ids";
import { FormatField } from "./format-field";
import { isComposing } from "./is-composing";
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
import { useAway } from "./use-away";
import { useExtras } from "./use-extras";
import type { Builder } from "./use-form-builder";
import { useRefreshForm } from "./use-refresh-form";

const COULD_NOT_SAVE =
  "We couldn't save this. Check your connection and try again.";

const selectKind = (state: { values: ItemDraft }): FormItemKind =>
  state.values.kind;
const selectIsCustom = (state: { values: ItemDraft }): boolean =>
  state.values.format === CUSTOM;

const doNothing = () => undefined;

// What made the editor save, which decides where focus goes.
const SaveCause = {
  Enter: "enter",
  // Another question or section was chosen.
  Choice: "choice",
  // A click on nothing in particular.
  ClickAway: "click-away",
  // The person went to something else, which keeps focus.
  MovedOn: "moved-on",
} as const;
type SaveCause = (typeof SaveCause)[keyof typeof SaveCause];

const fieldToReturnTo = (): HTMLElement | null =>
  document.querySelector<HTMLElement>(
    `#${ITEM_FORM_ID} :is(${FIRST_PROBLEM})`
  ) ?? document.querySelector<HTMLElement>(`#${ITEM_FORM_ID} input`);

// Edits a question or section in its place, or adds a new one. It saves and closes once the
// person moves on, by clicking away, Tab, Enter, or leaving the page.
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
  const { close, eventId, setNews, stay } = builder;
  const refresh = useRefreshForm();
  const requestFocus = useFocusRequest();
  const saved = item === undefined ? emptyDraft(isSection) : toDraft(item);
  const extras = useExtras(saved);
  const cause = useRef<SaveCause>(SaveCause.Enter);
  // Whether the save on its way closed the editor, shared by all who ask meanwhile.
  const saving = useRef<Promise<boolean> | null>(null);
  // Fails when offline, rather than waiting where the editor cannot be cancelled.
  const saveOptions = { networkMode: "always", onSuccess: refresh } as const;
  const create = useMutation(orpc.form.create.mutationOptions(saveOptions));
  const update = useMutation(orpc.form.update.mutationOptions(saveOptions));
  const { error, isPending } = item === undefined ? create : update;

  const returnsFocus = (): boolean =>
    cause.current === SaveCause.Enter || cause.current === SaveCause.Choice;

  // Not called once this editor has gone, so a late answer cannot close another.
  const whenAnswered = {
    onError: stay,
    onSuccess: ({ id }: FormItemView) => {
      setNews("Saved");
      close(returnsFocus() ? editButtonId(id) : undefined);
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
      if (stay() || cause.current !== SaveCause.MovedOn) {
        requestFocus(FIRST_PROBLEM);
      }
    },
  });

  const send = async (): Promise<boolean> => {
    // The alert shows any error.
    await form.handleSubmit().catch(doNothing);
    saving.current = null;

    return form.state.isSubmitSuccessful;
  };
  // Closes the editor, once saved if it has changes. Says whether it could.
  const save = async (newCause: SaveCause): Promise<boolean> => {
    forgetClick();
    cause.current = newCause;

    if (saving.current !== null) {
      return await saving.current;
    }

    // Enter on an untouched new one says what is missing.
    const asksForMore = item === undefined && newCause === SaveCause.Enter;

    if (form.state.isDefaultValue && !asksForMore) {
      close(returnsFocus() ? openerId : undefined);
      return true;
    }

    saving.current = send();

    return await saving.current;
  };

  const { forgetClick, insideProps } = useAway((toControl) => {
    save(toControl ? SaveCause.MovedOn : SaveCause.ClickAway);
  });
  const blocker = useBlocker({
    shouldBlockFn: async () => !(await save(SaveCause.MovedOn)),
    enableBeforeUnload: () => !form.state.isDefaultValue,
    withResolver: true,
  });

  // Only a short answer has a format, so it goes with the type.
  const dropFormat = ({ value }: { value: FormItemKind }) => {
    if (value !== FormItemKind.ShortText) {
      form.setFieldValue("format", ANY_TEXT);
      form.setFieldValue("example", "");
      extras.format.hide();
    }
  };
  const cancel = () => {
    close(openerId);
  };
  // Only the builder submits the form, to open another editor.
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save(SaveCause.Choice);
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    const { currentTarget, key, target } = event;

    // Popups send their keys here too, and Escape there only closes them.
    if (
      !(target instanceof Element && currentTarget.contains(target)) ||
      isComposing(event)
    ) {
      return;
    }

    if (key === "Escape" && saving.current === null) {
      cancel();
      return;
    }

    if (
      key === "Enter" &&
      target.matches("input[name=label], input[name=example]")
    ) {
      event.preventDefault();
      save(SaveCause.Enter);
    }
  };

  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: the keys are its fields' own, handled here for all of them.
    <form
      id={ITEM_FORM_ID}
      noValidate
      onKeyDown={handleKeyDown}
      onSubmit={handleSubmit}
      {...insideProps}
    >
      <FieldGroup className="gap-5">
        {isSection ? (
          <>
            <form.AppField name="label">
              {(field) => <field.TextField autoFocus label="Section title" />}
            </form.AppField>
            <form.AppField name="description">
              {(field) => <field.TextAreaField label="Description" />}
            </form.AppField>
          </>
        ) : (
          <>
            <div className="grid items-start gap-5 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <form.AppField name="label">
                  {(field) => <field.TextField autoFocus label="Question" />}
                </form.AppField>
              </div>
              <form.AppField listeners={{ onChange: dropFormat }} name="kind">
                {() => <KindField isFixed={(item?.answerCount ?? 0) > 0} />}
              </form.AppField>
            </div>
            <form.Subscribe selector={selectKind}>
              {(kind) =>
                isChoiceKind(kind) ? (
                  <form.AppField name="options">
                    {() => <OptionsField />}
                  </form.AppField>
                ) : null
              }
            </form.Subscribe>
            {extras.format.isShown ? (
              <div className="grid items-start gap-5 sm:grid-cols-2">
                <form.AppField name="format">
                  {() => <FormatField autoFocus={extras.format.takesFocus} />}
                </form.AppField>
                <form.Subscribe selector={selectIsCustom}>
                  {(isCustom) =>
                    isCustom ? (
                      <form.AppField name="example">
                        {(field) => (
                          <field.TextField
                            description="Letters stand for any letter and digits for any digit, like A0000000A."
                            label="Example answer"
                          />
                        )}
                      </form.AppField>
                    ) : null
                  }
                </form.Subscribe>
              </div>
            ) : null}
            {extras.helpText.isShown ? (
              <form.AppField name="description">
                {(field) => (
                  <field.TextAreaField
                    autoFocus={extras.helpText.takesFocus}
                    label="Help text"
                  />
                )}
              </form.AppField>
            ) : null}
            <form.Subscribe selector={selectKind}>
              {(kind) => {
                const canAddFormat =
                  kind === FormItemKind.ShortText && !extras.format.isShown;

                if (extras.helpText.isShown && !canAddFormat) {
                  return null;
                }

                return (
                  <div className="-ml-2.5 flex flex-wrap gap-1">
                    {extras.helpText.isShown ? null : (
                      <AddExtraButton
                        label="Help text"
                        name="Add help text"
                        onAdd={extras.helpText.show}
                      />
                    )}
                    {canAddFormat ? (
                      <AddExtraButton
                        label="Answer format"
                        name="Add answer format"
                        onAdd={extras.format.show}
                      />
                    ) : null}
                  </div>
                );
              }}
            </form.Subscribe>
          </>
        )}
        <FormAlert
          message={error === null ? null : errorMessage(error, COULD_NOT_SAVE)}
        />
        <div className="flex items-center gap-2 sm:gap-3">
          {isSection ? null : (
            <form.AppField name="required">
              {(field) => <field.SwitchField isCompact label="Required" />}
            </form.AppField>
          )}
          <p className="text-muted-foreground ml-auto text-right text-xs sm:text-sm">
            {isPending ? "Saving…" : "Saves when you click away"}
          </p>
          <Button
            className="-mr-2.5"
            disabled={isPending}
            onClick={cancel}
            type="button"
            variant="ghost"
          >
            Cancel
          </Button>
        </div>
      </FieldGroup>
      {/* In the form, so that a click in it is not a click away. */}
      <UnsavedChangesDialog
        description="What you've changed here will be lost."
        finalFocus={fieldToReturnTo}
        onLeave={blocker.proceed ?? doNothing}
        onStay={blocker.reset ?? doNothing}
        open={blocker.status === "blocked"}
      />
    </form>
  );
};
