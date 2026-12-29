import { cn } from "@bmc/ui/lib/utils";
import { useEffect, useRef, useState } from "react";

import { editorCode, loadRichText } from "./load-rich-text";
import type { RichTextFieldProps } from "./rich-text-props";
import { RichTextWaiting } from "./rich-text-waiting";
import { TextAreaField } from "./text-area-field";

// Text with bold, italics, lists and links, edited in place and kept as Markdown. Its editor is
// loaded on demand, with a plain box for the Markdown instead if it can't be.
export const RichTextField = ({
  autoFocus,
  inputClassName,
  ...props
}: RichTextFieldProps) => {
  const [Editor, setEditor] = useState(editorCode.loaded);
  const [hasFailed, setHasFailed] = useState(false);
  const [takesFocus, setTakesFocus] = useState(autoFocus);
  const busyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (Editor !== undefined) {
      return;
    }

    const showEditor = async () => {
      const arrived = await loadRichText();
      const form = busyRef.current?.closest("form");

      // The person has gone to another field meanwhile.
      if (form?.contains(document.activeElement)) {
        setTakesFocus(false);
      }

      // In a function, because React would call a bare one to get the state.
      setEditor(() => arrived);
      setHasFailed(arrived === undefined);
    };

    showEditor();
  }, [Editor]);

  if (Editor !== undefined) {
    return (
      <Editor
        {...props}
        autoFocus={takesFocus}
        inputClassName={inputClassName}
      />
    );
  }

  if (hasFailed) {
    return (
      <TextAreaField
        {...props}
        autoFocus={takesFocus}
        inputClassName={cn("leading-6 md:text-base", inputClassName)}
        isInline
      />
    );
  }

  return (
    <RichTextWaiting
      {...props}
      busyRef={busyRef}
      inputClassName={inputClassName}
    />
  );
};
