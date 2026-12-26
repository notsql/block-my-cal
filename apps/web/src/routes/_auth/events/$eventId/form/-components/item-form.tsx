import type { FormItemView } from "@bmc/models/form-item";
import { FormItemKind, formItemSchema } from "@bmc/models/form-item";
import { Button } from "@bmc/ui/components/button";
import { FieldGroup } from "@bmc/ui/components/field";
import { cn } from "@bmc/ui/lib/utils";
import { revalidateLogic } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import { useBlocker } from "@tanstack/react-router";
import type { KeyboardEvent, SubmitEvent } from "react";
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
import { useExtra } from "./use-extra";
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
  // Enter, or the button that adds a new one.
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

// Edits a question or section in its place, or adds a new one. It saves and closes on Enter,
// or once the person opens another or leaves the page. One that exists also does on a click
// away or Tab, while a new one waits for its own buttons.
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
  const { close, eventId, setNews, startsAtSubtext, stay } = builder;
  const refresh = useRefreshForm();
  const requestFocus = useFocusRequest();
  const isNew = item === undefined;
  const hint = isNew ? "" : "Saves when you click away";
  const saved = item === undefined ? emptyDraft(isSection) : toDraft(item);
  const format = useExtra(saved.format !== ANY_TEXT);
  const cause = useRef<SaveCause>(SaveCause.Enter);
  // Whether the save on its way closed the editor, shared by all who ask meanwhile.
  const saving = useRef<Promise<boolean> | null>(null);
  // Fails when offline, rather than waiting where the editor cannot be cancelled.
  const saveOptions = { networkMode: "always", onSuccess: refresh } as const;
  const create = useMutation(orpc.form.create.mutationOptions(saveOptions));
  const update = useMutation(orpc.form.update.mutationOptions(saveOptions));
  const { error, isPending } = item === undefined ? create : update;
  const status = isPending ? "Saving…" : hint;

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

    // Adding an untouched new one says what is missing.
    const asksForMore = isNew && newCause === SaveCause.Enter;

    if (form.state.isDefaultValue && !asksForMore) {
      close(returnsFocus() ? openerId : undefined);
      return true;
    }

    saving.current = send();

    return await saving.current;
  };

  const { forgetClick, insideProps } = useAway((toControl) => {
    // Once a new one is being saved, this only keeps focus where the person went.
    if (isNew && saving.current === null) {
      return;
    }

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
      format.hide();
    }
  };
  const cancel = () => {
    close(openerId);
  };
  // The builder submits the form too, without a button, to open another editor.
  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    const { submitter } = event.nativeEvent;

    event.preventDefault();
    save(submitter === null ? SaveCause.Choice : SaveCause.Enter);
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
          <div className="flex flex-col gap-1">
            <form.AppField name="label">
              {(field) => (
                <field.TextField
                  autoFocus={!startsAtSubtext}
                  inputClassName="border-input text-lg font-semibold md:text-lg"
                  isInline
                  label="Section title"
                  placeholder="Section title"
                />
              )}
            </form.AppField>
            <form.AppField name="description">
              {(field) => (
                <field.TextAreaField
                  autoFocus={startsAtSubtext}
                  inputClassName="text-muted-foreground"
                  isInline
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
                      autoFocus={!startsAtSubtext}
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
                      autoFocus={startsAtSubtext}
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
                  <form.AppField
                    listeners={{ onChange: dropFormat }}
                    name="kind"
                  >
                    {() => <KindField isFixed={(item?.answerCount ?? 0) > 0} />}
                  </form.AppField>
                </div>
                {/* As tall as the type, to line up with it. */}
                <div className="flex h-9 shrink-0 items-center">
                  <form.AppField name="required">
                    {(field) => (
                      <field.SwitchField isCompact label="Required" />
                    )}
                  </form.AppField>
                </div>
              </div>
            </div>
            <form.Subscribe selector={selectKind}>
              {(kind) =>
                isChoiceKind(kind) ? (
                  <form.AppField name="options">
                    {() => (
                      <OptionsField
                        isSingleChoice={kind === FormItemKind.SingleChoice}
                      />
                    )}
                  </form.AppField>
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
                      // Clear of the format's label, to line up with its select.
                      <div className="sm:pt-8">
                        <form.AppField name="example">
                          {(field) => (
                            <field.TextField
                              description="Letters stand for any letter and digits for any digit, like A0000000A."
                              isInline
                              label="Example answer"
                              placeholder="Example answer"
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
        <FormAlert
          message={error === null ? null : errorMessage(error, COULD_NOT_SAVE)}
        />
        <div className="flex items-center gap-2 sm:gap-3">
          <p className="text-muted-foreground ml-auto text-right text-xs sm:text-sm">
            {status}
          </p>
          <Button
            className={cn(!isNew && "-mr-2.5")}
            disabled={isPending}
            onClick={cancel}
            type="button"
            variant="ghost"
          >
            Cancel
          </Button>
          {isNew ? (
            // Keeps focus while it saves, to be pressed again if that fails.
            <Button
              className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
              disabled={isPending}
              focusableWhenDisabled
              type="submit"
            >
              {isSection ? "Add section" : "Add question"}
            </Button>
          ) : null}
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
