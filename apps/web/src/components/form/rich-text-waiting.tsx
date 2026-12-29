import {
  Field,
  FieldDescription,
  FieldError,
  FieldTitle,
} from "@bmc/ui/components/field";
import { cn } from "@bmc/ui/lib/utils";
import type { Ref } from "react";
import { useEffect, useState } from "react";

import { MESSAGE_CLASS } from "@/components/booking/message-classes";

import { fieldMessages } from "./field-messages";
import { useFieldContext } from "./form-context";
import { INLINE_INPUT } from "./inline-input";
import { messageCode } from "./load-rich-text";
import type { RichTextFieldProps } from "./rich-text-props";

// The text where its editor is about to be, laid out like it so that nothing moves.
export const RichTextWaiting = ({
  busyRef,
  description,
  inputClassName,
  label,
  placeholder,
}: Omit<RichTextFieldProps, "autoFocus"> & {
  busyRef: Ref<HTMLDivElement>;
}) => {
  const field = useFieldContext<string>();
  const [Message, setMessage] = useState(messageCode.loaded);
  const messages = fieldMessages(field.state.meta.errors);
  const { value } = field.state;

  useEffect(() => {
    const format = async () => {
      const arrived = await messageCode.load();
      // In a function, because React would call a bare one to get the state.
      setMessage(() => arrived);
    };

    format();
  }, []);

  const plain =
    value === "" ? (
      <p className="text-muted-foreground">{placeholder}</p>
    ) : (
      <p className="whitespace-pre-wrap">{value}</p>
    );

  return (
    <Field data-invalid={messages.length > 0}>
      <FieldTitle className="sr-only">{label}</FieldTitle>
      <div aria-busy="true" ref={busyRef}>
        {/* Where the editor's buttons go. */}
        <div className="h-7" />
        {/* Its links are only for guests. */}
        <div
          className={cn(
            "min-h-9 border py-1.75 text-base",
            INLINE_INPUT,
            MESSAGE_CLASS,
            inputClassName
          )}
          inert
        >
          {Message === undefined || value === "" ? (
            plain
          ) : (
            <Message message={value} />
          )}
        </div>
      </div>
      {description === undefined ? null : (
        <FieldDescription>{description}</FieldDescription>
      )}
      <FieldError errors={messages} />
    </Field>
  );
};
