import { cn } from "@bmc/ui/lib/utils";
import Markdown from "react-markdown";

import { escapeMarkdown } from "./escape-markdown";
import { MESSAGE_CLASS } from "./message-classes";
import { MESSAGE_MARKDOWN } from "./message-markdown";

// The organiser's words to guests, with basic Markdown and its web links made real.
export const FormMessage = ({
  className,
  message,
}: {
  className?: string;
  message: string;
}) => {
  if (message === "") {
    return null;
  }

  return (
    <div className={cn(MESSAGE_CLASS, className)}>
      <Markdown {...MESSAGE_MARKDOWN}>{escapeMarkdown(message)}</Markdown>
    </div>
  );
};
