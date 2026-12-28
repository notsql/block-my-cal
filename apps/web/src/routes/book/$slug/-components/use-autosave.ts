import type { GuestDraft } from "@bmc/models/guest";
import { useEffect, useEffectEvent, useState } from "react";

import { contentsOf, createDraftSaver } from "./draft-saver";

// Saves what is filled in by itself, under an address whose proof is given.
export const useAutosave = ({
  draft,
  email,
  isFilledIn,
  onSaved,
  proof,
  slug,
}: {
  draft: GuestDraft;
  email: string;
  isFilledIn: boolean;
  onSaved: (email: string) => void;
  // Left out until the address is proven and any draft it has is dealt with.
  proof: string | undefined;
  slug: string;
}) => {
  const [saved, setSaved] = useState<string | null>(null);
  const [saver] = useState(() =>
    createDraftSaver((answered) => {
      setSaved(answered === null ? null : contentsOf(answered));

      if (answered !== null) {
        onSaved(answered.email);
      }
    })
  );
  const contents = contentsOf({ draft, email });
  const update = useEffectEvent(() => {
    saver.update(
      proof === undefined || !isFilledIn ? null : { draft, email, proof, slug }
    );
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: each is a reason to look again.
  useEffect(() => {
    update();
  }, [contents, isFilledIn, proof, slug]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        saver.saveNow();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      saver.update(null);
    };
  }, [saver]);

  return {
    isSaved: saved === contents,
    markLoaded: saver.markLoaded,
    resume: saver.resume,
    stop: saver.stop,
  };
};
