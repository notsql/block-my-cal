import { CheckIcon, CopyIcon as CopyGlyph } from "lucide-react";

// Turns into a tick for as long as `isCopied`.
export const CopyIcon = ({ isCopied }: { isCopied: boolean }) =>
  isCopied ? (
    <CheckIcon
      aria-hidden="true"
      className="animate-in fade-in-0 zoom-in-50 ease-settle duration-200"
      key="copied"
    />
  ) : (
    <CopyGlyph
      aria-hidden="true"
      className="animate-in fade-in-0 duration-200"
      key="copy"
    />
  );
