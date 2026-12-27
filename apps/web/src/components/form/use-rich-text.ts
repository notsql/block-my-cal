import type { Node } from "@tiptap/pm/model";
import type { EditorView } from "@tiptap/pm/view";
import { useEditor } from "@tiptap/react";
import { useEffect, useRef, useState } from "react";

import { docToMessage } from "./doc-to-message";
import { messageToDoc } from "./message-to-doc";
import { richTextExtensions } from "./rich-text-extensions";

interface RichText {
  attributes: Record<string, string>;
  autoFocus?: boolean;
  onBlur: () => void;
  onChange: (value: string) => void;
  placeholder?: string;
  value: string;
}

// Plain text goes in as it is, where the editor would make a list of numbered lines.
const pastePlainText = (
  view: EditorView,
  { clipboardData }: ClipboardEvent,
  slice: Parameters<EditorView["state"]["tr"]["replaceSelection"]>[0]
): boolean => {
  if (
    !clipboardData?.getData("text/plain") ||
    clipboardData.getData("text/html")
  ) {
    return false;
  }

  view.dispatch(view.state.tr.replaceSelection(slice).scrollIntoView());

  return true;
};

// An editor for a Markdown string, which stays as it was written until its words or formatting
// differ.
export const useRichText = ({
  attributes,
  autoFocus,
  onBlur,
  onChange,
  placeholder,
  value,
}: RichText) => {
  const [content] = useState(() => messageToDoc(value));
  const [extensions] = useState(() => richTextExtensions(placeholder));
  // What was last put in the editor from outside it, and the value that is in it now.
  const start = useRef<{ doc: Node; value: string } | null>(null);
  const current = useRef(value);

  const editor = useEditor({
    autofocus: autoFocus ? "end" : false,
    content,
    editorProps: { attributes, handlePaste: pastePlainText },
    // Others would format what is typed literally.
    enableInputRules: ["bulletList", "orderedList"],
    enablePasteRules: false,
    extensions,
    onBlur,
    onUpdate: ({ editor: { state } }) => {
      const isBack = start.current?.doc.eq(state.doc);
      current.current = isBack
        ? (start.current?.value ?? "")
        : docToMessage(state.doc);
      onChange(current.current);
    },
  });

  useEffect(() => {
    if (value !== current.current) {
      current.current = value;
      editor.commands.setContent(messageToDoc(value), { emitUpdate: false });
      start.current = null;
    }

    start.current ??= { doc: editor.state.doc, value };
  }, [editor, value]);

  return editor;
};
