import { onDemand } from "./on-demand";

// Both are large, and most forms have no rich text.
export const editorCode = onDemand(async () => {
  const { RichTextEditorField } = await import("./rich-text-editor-field");

  return RichTextEditorField;
});
export const messageCode = onDemand(async () => {
  const { FormMessage } = await import("@/components/booking/form-message");

  return FormMessage;
});

// The editor, and what shows its text until it is there.
export const loadRichText = async () => {
  messageCode.load();

  return await editorCode.load();
};
