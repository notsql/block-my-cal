import { Button } from "@bmc/ui/components/button";
import { FieldGroup } from "@bmc/ui/components/field";
import { ORPCError } from "@orpc/client";
import { useBlocker } from "@tanstack/react-router";
import type { KeyboardEvent, ReactNode, RefObject, SubmitEvent } from "react";
import { useRef } from "react";

import { FIRST_PROBLEM } from "@/components/booking/use-focus-request";
import { FormAlert } from "@/components/form/form-alert";
import { errorMessage } from "@/lib/error-message";

import { UnsavedChangesDialog } from "../../-components/unsaved-changes-dialog";
import { ITEM_FORM_ID } from "./element-ids";
import { isComposing } from "./is-composing";
import { returnsFocus, SaveCause } from "./save-cause";
import { useAway } from "./use-away";
import type { Builder } from "./use-form-builder";

const COULD_NOT_SAVE =
  "We couldn't save this. Check your connection and try again.";

// The API says why it refused. A dropped connection has only the browser's own words.
const failureMessage = (error: Error | null): string | null => {
  if (error === null) {
    return null;
  }

  return error instanceof ORPCError
    ? errorMessage(error, COULD_NOT_SAVE)
    : COULD_NOT_SAVE;
};

const doNothing = () => undefined;

const SAVES_ON_ENTER = [
  "input[name=label]",
  "input[name=example]",
  "input[name=name]",
  "input[type=number]",
  "input[role=combobox]",
].join(", ");

// Whether a key is for the editor. Popups send theirs here too, and one that is open keeps
// the keys of the field it belongs to: Escape there only closes it.
const isFieldKey = (event: KeyboardEvent<HTMLFormElement>): boolean => {
  const { currentTarget, target } = event;

  return (
    target instanceof Element &&
    currentTarget.contains(target) &&
    !target.matches("[aria-expanded=true]") &&
    !isComposing(event)
  );
};

const fieldToReturnTo = (): HTMLElement | null =>
  document.querySelector<HTMLElement>(
    `#${ITEM_FORM_ID} :is(${FIRST_PROBLEM})`
  ) ??
  document.querySelector<HTMLElement>(
    `#${ITEM_FORM_ID} :is(button:not(.rte-toolbar *), input, textarea, [role=textbox])`
  );

// The form around whatever is being edited. It saves and closes on Enter in a title, or once
// the person opens another editor or leaves the page. What exists already also does on a click
// away or Tab, while something new waits for its own buttons.
export const EditorForm = ({
  addLabel,
  builder,
  causeRef,
  children,
  error,
  form,
  isPending,
  openerId,
}: {
  // The button that adds something new; left out for what exists already.
  addLabel?: string;
  builder: Builder;
  // What made it save last, which its owner reads once the save is answered.
  causeRef: RefObject<SaveCause>;
  children: ReactNode;
  // Why the last save failed.
  error: Error | null;
  form: {
    handleSubmit: () => Promise<void>;
    state: { isDefaultValue: boolean; isSubmitSuccessful: boolean };
  };
  isPending: boolean;
  // The button that opened this, which gets focus back if nothing is saved.
  openerId: string;
}) => {
  const { close } = builder;
  const isNew = addLabel !== undefined;
  const hint = isNew ? "" : "Saves when you click away";
  const status = isPending ? "Saving…" : hint;
  // Whether the save on its way closed the editor, shared by all who ask meanwhile.
  const saving = useRef<Promise<boolean> | null>(null);

  const send = async (): Promise<boolean> => {
    // The alert shows any error.
    await form.handleSubmit().catch(doNothing);
    saving.current = null;

    return form.state.isSubmitSuccessful;
  };
  // Closes the editor, once saved if it has changes. Says whether it could.
  const save = async (cause: SaveCause): Promise<boolean> => {
    forgetClick();
    causeRef.current = cause;

    if (saving.current !== null) {
      return await saving.current;
    }

    // Adding an untouched new one says what is missing.
    const asksForMore = isNew && cause === SaveCause.Enter;

    if (form.state.isDefaultValue && !asksForMore) {
      close(returnsFocus(cause) ? openerId : undefined);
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

  const cancel = () => {
    close(openerId);
  };
  // Closes the editor too, as it may be for this same page, with a dialog over it.
  const leave = () => {
    blocker.proceed?.();
    close();
  };
  // The builder submits the form too, without a button, to open another editor.
  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    const { submitter } = event.nativeEvent;

    event.preventDefault();
    save(submitter === null ? SaveCause.Choice : SaveCause.Enter);
  };
  // Heard before the fields: a combobox would use Escape up to clear its text.
  const handleEscape = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== "Escape" || !isFieldKey(event)) {
      return;
    }

    event.stopPropagation();

    if (saving.current === null) {
      cancel();
    }
  };
  const handleEnter = (event: KeyboardEvent<HTMLFormElement>) => {
    const { key, target } = event;

    if (
      key === "Enter" &&
      isFieldKey(event) &&
      target instanceof Element &&
      target.matches(SAVES_ON_ENTER)
    ) {
      // Or the browser may submit the form as well.
      event.preventDefault();
      save(SaveCause.Enter);
    }
  };

  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: the keys are its fields' own, handled here for all of them.
    <form
      id={ITEM_FORM_ID}
      noValidate
      onKeyDown={handleEnter}
      onKeyDownCapture={handleEscape}
      onSubmit={handleSubmit}
      {...insideProps}
    >
      <FieldGroup className="gap-5">
        {children}
        <FormAlert message={failureMessage(error)} />
        <div className="flex items-center gap-2 sm:gap-3">
          <p className="text-muted-foreground ml-auto text-right text-xs sm:text-sm">
            {status}
          </p>
          <Button
            disabled={isPending}
            onClick={cancel}
            type="button"
            variant="outline"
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
              {addLabel}
            </Button>
          ) : null}
        </div>
      </FieldGroup>
      {/* In the form, so that a click in it is not a click away. */}
      <UnsavedChangesDialog
        description="What you've changed here will be lost."
        finalFocus={fieldToReturnTo}
        onLeave={leave}
        onStay={blocker.reset ?? doNothing}
        open={blocker.status === "blocked"}
      />
    </form>
  );
};
