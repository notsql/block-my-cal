import { RichTextEditor } from "@bmc/ui/components/editor/rich-text-editor";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldTitle,
} from "@bmc/ui/components/field";
import { cn } from "@bmc/ui/lib/utils";
import { useId } from "react";

import { MESSAGE_CLASS } from "@/components/booking/message-classes";

import { fieldMessages } from "./field-messages";
import { useFieldContext } from "./form-context";
import { INLINE_INPUT } from "./inline-input";
import { InlineShade } from "./inline-shade";
import { useRichText } from "./use-rich-text";

const LABELS = {
  bulletListControlLabel: "Bulleted list",
  linkEditorInputPlaceholder: "example.com",
  linkEditorInvalidUrl: "Enter a web address, like example.com",
  orderedListControlLabel: "Numbered list",
};

// Text with bold, italics, lists and links, edited in place and kept as Markdown.
export const RichTextField = ({
  autoFocus,
  description,
  inputClassName,
  label,
  placeholder,
}: {
  // Takes the keyboard as it appears, at the end of its text.
  autoFocus?: boolean;
  description?: string;
  inputClassName?: string;
  label: string;
  placeholder?: string;
}) => {
  const field = useFieldContext<string>();
  const labelId = useId();
  const messages = fieldMessages(field.state.meta.errors);
  const invalid = messages.length > 0;
  const editor = useRichText({
    attributes: {
      "aria-invalid": String(invalid),
      "aria-labelledby": labelId,
      "aria-multiline": "true",
      // The editor's own styles are outside any layer, so only important ones win.
      class: cn(
        "aria-invalid:border-destructive min-h-9! border px-0! py-1.75! text-base outline-none",
        INLINE_INPUT,
        MESSAGE_CLASS,
        "max-w-none *:max-w-prose",
        inputClassName
      ),
      role: "textbox",
      spellcheck: "true",
    },
    autoFocus,
    onBlur: field.handleBlur,
    onChange: field.handleChange,
    placeholder,
    value: field.state.value,
  });

  return (
    <Field data-invalid={invalid}>
      <FieldTitle className="sr-only" id={labelId}>
        {label}
      </FieldTitle>
      {/* Not its "document" look: the text looks as FormMessage shows it. */}
      <RichTextEditor
        className="rounded-none border-0 bg-transparent"
        editor={editor}
        labels={LABELS}
        preset="message"
        variant="compact"
      >
        <RichTextEditor.Toolbar className="-ml-1.5 justify-start border-b-0 bg-transparent p-0">
          <RichTextEditor.ControlsGroup>
            <RichTextEditor.Bold />
            <RichTextEditor.Italic />
            <RichTextEditor.BulletList />
            <RichTextEditor.OrderedList />
            <RichTextEditor.Link />
          </RichTextEditor.ControlsGroup>
        </RichTextEditor.Toolbar>
        <InlineShade startsShaded={autoFocus}>
          <RichTextEditor.Content />
        </InlineShade>
      </RichTextEditor>
      {description === undefined ? null : (
        <FieldDescription>{description}</FieldDescription>
      )}
      <FieldError errors={messages} />
    </Field>
  );
};
