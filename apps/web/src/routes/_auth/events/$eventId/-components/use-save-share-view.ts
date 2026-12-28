import type { EventSettings } from "@bmc/models/event";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { failureMessage } from "./save-failure";
import type { ShareDetailProps } from "./share-views";
import {
  changedSettings,
  useSettingsBeingSaved,
  useUpdateSettings,
} from "./use-update-settings";

// Saves what one of Share's views changes, then leaves it.
export const useSaveShareView = ({
  event,
  isOpen,
  onBack,
}: ShareDetailProps) => {
  const { mutateAsync } = useUpdateSettings(event);
  const isSaving = useSettingsBeingSaved(event) !== undefined;
  const [failure, setFailure] = useState<Error | null>(null);
  // A late answer must not move someone who has already left this view.
  const isShownRef = useRef<boolean>(false);

  useEffect(() => {
    isShownRef.current = isOpen;

    return () => {
      isShownRef.current = false;
    };
  }, [isOpen]);

  const save = async (changed: Partial<EventSettings>) => {
    setFailure(null);

    await mutateAsync(changedSettings(event, changed))
      .then(() => {
        toast.success("Changes saved");

        if (isShownRef.current) {
          onBack();
        }
      })
      .catch((error: Error) => {
        if (isShownRef.current) {
          setFailure(error);
          return;
        }

        toast.error(failureMessage(error));
      });
  };

  return { failure, isSaving, save };
};
