import { Button } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { PlusIcon } from "lucide-react";
import { useId } from "react";

import { FormMessage } from "@/components/booking/form-message";

import { EditButton } from "./edit-button";
import { MESSAGE_ID } from "./element-ids";
import { MessageForm } from "./message-form";
import { POINTED_TEXT } from "./pointed-piece";
import type { Builder } from "./use-form-builder";

// The message guests read before they start, or a way to add one.
export const MessageBlock = ({
  builder,
  message,
}: {
  builder: Builder;
  message: string;
}) => {
  const descriptionId = useId();
  const add = () => {
    builder.open(MESSAGE_ID);
  };

  if (builder.openEditor === MESSAGE_ID) {
    return (
      <div className="bg-muted/50 px-5 py-4 sm:px-8 md:px-6">
        <MessageForm builder={builder} message={message} />
      </div>
    );
  }

  if (message === "") {
    return (
      <div className="border-y">
        <Button
          className="text-muted-foreground h-12 w-full rounded-none focus-visible:ring-inset"
          id={MESSAGE_ID}
          onClick={add}
          type="button"
          variant="ghost"
        >
          <PlusIcon aria-hidden="true" />
          Add a message
        </Button>
      </div>
    );
  }

  return (
    <section
      aria-label="Message"
      className="relative px-5 py-4 sm:px-8 md:px-6"
    >
      <EditButton
        builder={builder}
        describedBy={descriptionId}
        editorId={MESSAGE_ID}
        name="message"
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
