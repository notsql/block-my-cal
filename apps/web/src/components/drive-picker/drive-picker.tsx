import { useEffect, useRef } from "react";
import { z } from "zod";

import { ENV } from "@/env";

const pickedSchema = z.object({
  docs: z.array(z.object({ id: z.string() })).min(1),
});

// Google's own picker, which opens as soon as it is on the page. Picking a file there is
// what lets bmc open it under the drive.file scope.
export const DrivePicker = ({
  mimeType,
  onCancel,
  onPicked,
  title,
  token,
}: {
  // The only kind of file it offers.
  mimeType: string;
  onCancel: () => void;
  onPicked: (fileId: string) => void;
  title: string;
  token: string;
}) => {
  const ref = useRef<HTMLElement>(null);

  // Loaded here, not at the top: it defines elements, which the server cannot.
  useEffect(() => {
    import("@googleworkspace/drive-picker-element").catch(onCancel);
  }, [onCancel]);

  useEffect(() => {
    const picker = ref.current;

    if (!picker) {
      return;
    }

    const picked = (event: Event) => {
      const detail = pickedSchema.safeParse(
        event instanceof CustomEvent ? event.detail : null
      );
      const [first] = detail.data?.docs ?? [];

      if (!first) {
        onCancel();
        return;
      }

      onPicked(first.id);
    };

    picker.addEventListener("picker-picked", picked);
    picker.addEventListener("picker-canceled", onCancel);
    picker.addEventListener("picker-error", onCancel);

    return () => {
      picker.removeEventListener("picker-picked", picked);
      picker.removeEventListener("picker-canceled", onCancel);
      picker.removeEventListener("picker-error", onCancel);
    };
  }, [onCancel, onPicked]);

  return (
    <drive-picker
      app-id={ENV.VITE_GOOGLE_APP_ID}
      developer-key={ENV.VITE_GOOGLE_API_KEY}
      oauth-token={token}
      ref={ref}
      title={title}
    >
      <drive-picker-docs-view mime-types={mimeType} />
    </drive-picker>
  );
};
