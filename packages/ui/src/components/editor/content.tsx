import { EditorContent } from "@tiptap/react";

import { useRichTextEditorContext } from "./core/context";
import type { RichTextEditorContentProps } from "./core/types";
import { LinkMenu } from "./link/link-menu";
import { cn } from "./ui/utils";

export const Content = ({
  children,
  className,
}: RichTextEditorContentProps) => {
  const { editor, preset, variant } = useRichTextEditorContext();

  return (
    <div className="relative">
      <EditorContent
        editor={editor}
        className={cn(
          "rte-content editorcn-content w-full",
          variant === "default" && "rounded-lg bg-[var(--card,var(--background))] shadow-xs dark:bg-background/60 dark:shadow-none",
          className
        )}
        data-preset={preset}
        spellCheck={false}
      />
      {children}
      <LinkMenu />
    </div>
  );
};
