import { useState } from "react";

const Extra = {
  Hidden: "hidden",
  // There from the start, so it leaves focus alone.
  Kept: "kept",
  // Asked for, so it takes focus as it appears.
  Asked: "asked",
} as const;
type Extra = (typeof Extra)[keyof typeof Extra];

// A field most questions do without, which waits to be asked for. Once shown it stays, even
// when emptied, until it is hidden or the editor closes.
export const useExtra = (isUsed: boolean) => {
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
