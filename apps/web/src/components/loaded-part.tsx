import { DialogHeader, DialogTitle } from "@bmc/ui/components/dialog";
import { Skeleton } from "@bmc/ui/components/skeleton";
import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";

import type { OnDemand } from "@/components/form/on-demand";
import { ListFailed } from "@/components/list-failed";

// The part of a dialog whose code is loaded on demand, normally there before the dialog opens.
export const LoadedPart = <Code,>({
  children,
  code,
  skeletonClass,
  title,
}: {
  children: (loaded: Code) => ReactNode;
  code: OnDemand<Code>;
  // About as tall as the part itself.
  skeletonClass: string;
  // The dialog's title, if the part brings it.
  title?: string;
}) => {
  const [loaded, setLoaded] = useState<Code | undefined>(code.loaded);
  const [hasFailed, setHasFailed] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  const load = useCallback(async () => {
    const arrived = await code.load();

    // In a function, because React would call a bare component to get the state.
    setLoaded(() => arrived);
    setHasFailed(arrived === undefined);
    setIsRetrying(false);
  }, [code]);

  useEffect(() => {
    if (loaded === undefined) {
      load();
    }
  }, [load, loaded]);

  const retry = () => {
    setIsRetrying(true);
    load();
  };

  if (loaded !== undefined) {
    return children(loaded);
  }

  return (
    <>
      {title === undefined ? null : (
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
      )}
      {hasFailed ? (
        <ListFailed
          message="We couldn't load this. Check your connection and try again."
          onRetry={retry}
          retrying={isRetrying}
        />
      ) : (
        <Skeleton className={skeletonClass} />
      )}
    </>
  );
};
