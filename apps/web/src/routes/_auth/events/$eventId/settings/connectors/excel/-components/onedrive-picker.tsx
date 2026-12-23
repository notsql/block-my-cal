import { useEffect, useRef } from "react";

import { connectPicker } from "./connect-picker";

export const OneDrivePicker = ({
  onCancel,
  onPicked,
  pickerUrl,
  token,
}: {
  onCancel: () => void;
  onPicked: (workbookId: string) => void;
  pickerUrl: string;
  token: string;
}) => {
  const ref = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!ref.current) {
      return;
    }

    return connectPicker({
      frame: ref.current,
      onCancel,
      onPicked,
      pickerUrl,
      token,
    });
  }, [onCancel, onPicked, pickerUrl, token]);

  return (
    <iframe
      className="min-h-0 w-full flex-1 border-t"
      name="onedrive-picker"
      ref={ref}
      sandbox="allow-forms allow-popups allow-same-origin allow-scripts"
      title="Your OneDrive"
    />
  );
};
