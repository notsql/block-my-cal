import Markdown from "react-markdown";

import { escapeMarkdown } from "./escape-markdown";
import { MESSAGE_MARKDOWN } from "./message-markdown";

// The organiser's message to guests, with basic Markdown and its web links made real.
export const FormMessage = ({ message }: { message: string }) => {
  if (message === "") {
    return null;
  }

  return (
    <div className="max-w-prose space-y-4 wrap-break-word">
      <Markdown {...MESSAGE_MARKDOWN}>{escapeMarkdown(message)}</Markdown>
    </div>
  );
};
