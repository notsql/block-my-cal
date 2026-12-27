import { Button } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { PlusIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useId } from "react";

import { FormMessage } from "@/components/booking/form-message";

import { EditButton } from "./edit-button";
import { POINTED_TEXT } from "./pointed-piece";
import type { Builder } from "./use-form-builder";

// A message for guests, which opens to be edited, or a way to add one.
export const MessageBlock = ({
  addLabel,
  builder,
  buttonClassName,
  children,
  className,
  editorId,
  label,
  message,
  name,
}: {
  addLabel: string;
  builder: Builder;
  // For the button that adds or edits it, which covers the whole block.
  buttonClassName?: string;
  // Its editor.
  children: ReactNode;
  // For the block while there is no message.
  className?: string;
  editorId: string;
  label: string;
  message: string;
  // What its edit button says it edits.
  name: string;
}) => {
  const descriptionId = useId();
  const add = () => {
    builder.open(editorId);
  };

  if (builder.openEditor === editorId) {
    return (
      <div className="bg-muted/50 px-5 py-4 sm:px-8 md:px-6">{children}</div>
    );
  }

  if (message === "") {
    return (
      <div className={className}>
        <Button
          className={cn(
            "text-muted-foreground h-12 w-full rounded-none focus-visible:ring-inset",
            buttonClassName
          )}
          id={editorId}
          onClick={add}
          type="button"
          variant="ghost"
        >
          <PlusIcon aria-hidden="true" />
          {addLabel}
        </Button>
      </div>
    );
  }

  return (
    <section aria-label={label} className="relative px-5 py-4 sm:px-8 md:px-6">
      <EditButton
        builder={builder}
        className={buttonClassName}
        describedBy={descriptionId}
        editorId={editorId}
        name={name}
      />
      {/* Screen readers skip what is inert, so they get the text from here. */}
      <div hidden id={descriptionId}>
        <FormMessage message={message} />
      </div>
      {/* Its links are only for guests: a click anywhere opens the editor. */}
      <div
        className={cn("pointer-events-none relative", POINTED_TEXT)}
        data-piece
        inert
      >
        <FormMessage message={message} />
      </div>
    </section>
  );
};
