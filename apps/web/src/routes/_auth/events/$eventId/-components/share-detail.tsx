import { Button } from "@bmc/ui/components/button";
import {
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@bmc/ui/components/dialog";
import { useStore } from "@tanstack/react-form";
import { ChevronLeftIcon } from "lucide-react";
import type { FormEvent, ReactNode } from "react";

import { FormAlert } from "@/components/form/form-alert";
import { useFormContext } from "@/components/form/form-context";
import { SubmitButton } from "@/components/form/submit-button";

import { failureMessage } from "./save-failure";
import { useFocusOnMount } from "./use-focus-on-mount";

// The frame around one thing to change in Share, inside its form's AppForm.
export const ShareDetail = ({
  children,
  failure,
  isSaving,
  onBack,
  title,
}: {
  children: ReactNode;
  failure: Error | null;
  // This or anything else about the event.
  isSaving: boolean;
  onBack: () => void;
  title: string;
}) => {
  const form = useFormContext();
  const hasChanges = useStore(form.store, (state) => !state.isDefaultValue);
  const titleRef = useFocusOnMount<HTMLHeadingElement>(true);

  const handleSubmit = (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault();

    if (isSaving || !hasChanges) {
      return;
    }

    form.handleSubmit();
  };

  return (
    <>
      <DialogHeader>
        {/* Keeps the title level with the dialog's own Close button. */}
        <div className="-my-2 -ml-2 flex items-center gap-1">
          <Button
            aria-label="Back"
            onClick={onBack}
            size="icon-sm"
            variant="ghost"
          >
            <ChevronLeftIcon aria-hidden="true" />
          </Button>
          <DialogTitle className="outline-none" ref={titleRef} tabIndex={-1}>
            {title}
          </DialogTitle>
        </div>
      </DialogHeader>
      <form
        className="flex min-w-0 flex-col gap-6"
        noValidate
        onSubmit={handleSubmit}
      >
        {children}
        <FormAlert message={failureMessage(failure)} />
        <DialogFooter>
          <Button onClick={onBack} type="button" variant="outline">
            Cancel
          </Button>
          <SubmitButton
            disabled={isSaving || !hasChanges}
            label="Save"
            pendingLabel="Saving…"
          />
        </DialogFooter>
      </form>
    </>
  );
};
