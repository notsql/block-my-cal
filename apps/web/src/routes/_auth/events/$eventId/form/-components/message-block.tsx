import { Button } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import type { ReactNode } from "react";
import { useId } from "react";

import { FormMessage } from "@/components/booking/form-message";
import { InlineShade } from "@/components/form/inline-shade";

import { EditButton } from "./edit-button";
import { POINTED_TEXT } from "./pointed-piece";
import type { Builder } from "./use-form-builder";

// A message for guests, which opens to be edited, or a line of placeholder text to write one in.
export const MessageBlock = ({
  addLabel,
  builder,
  buttonClassName,
  caption,
  children,
  editorId,
  label,
  message,
  name,
  placeholder,
}: {
  addLabel: string;
  builder: Builder;
  // For the button that edits it, which covers the whole block.
  buttonClassName?: string;
  // Above the line that adds one, where nothing else on the page names it.
  caption?: string;
  // Its editor.
  children: ReactNode;
  editorId: string;
  label: string;
  message: string;
  // What its edit button says it edits.
  name: string;
  // What to write, on the line that adds one.
  placeholder: string;
}) => {
  const descriptionId = useId();
  const add = () => {
    builder.open(editorId);
  };

  if (builder.openEditor === editorId) {
    return <div className="bg-muted/50 px-5 py-4 sm:px-8">{children}</div>;
  }

  if (message === "") {
    return (
      <div className="flex flex-col gap-2 px-5 py-4 sm:px-8">
        {caption === undefined ? null : (
          <p className="text-sm font-medium">{caption}</p>
        )}
        <InlineShade>
          <Button
            aria-describedby={descriptionId}
            aria-label={addLabel}
            className="text-muted-foreground hover:text-muted-foreground h-auto min-h-9 w-full cursor-text justify-start rounded-sm border-0 px-0 py-1.75 text-left text-base font-normal whitespace-normal hover:bg-transparent active:not-aria-[haspopup]:translate-y-0"
            id={editorId}
            onClick={add}
            type="button"
            variant="ghost"
          >
            <span id={descriptionId}>{placeholder}</span>
          </Button>
        </InlineShade>
      </div>
    );
  }

  return (
    <section aria-label={label} className="relative px-5 py-4 sm:px-8">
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
