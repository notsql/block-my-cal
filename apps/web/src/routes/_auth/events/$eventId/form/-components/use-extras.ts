import { useState } from "react";

import { ANY_TEXT } from "./answer-format";
import type { ItemDraft } from "./item-draft";

const Extra = {
  Hidden: "hidden",
  // There from the start, so it leaves focus alone.
  Kept: "kept",
  // Asked for, so it takes focus as it appears.
  Asked: "asked",
} as const;
type Extra = (typeof Extra)[keyof typeof Extra];

const useExtra = (isUsed: boolean) => {
  const [extra, setExtra] = useState<Extra>(isUsed ? Extra.Kept : Extra.Hidden);

  return {
    hide: () => {
      setExtra(Extra.Hidden);
    },
    isShown: extra !== Extra.Hidden,
    show: () => {
      setExtra(Extra.Asked);
    },
    takesFocus: extra === Extra.Asked,
  };
};

// The fields most questions do without, which wait to be asked for. Once shown they stay, even
// when emptied, until the editor closes.
export const useExtras = ({ description, format }: ItemDraft) => ({
  format: useExtra(format !== ANY_TEXT),
  helpText: useExtra(description !== ""),
});
