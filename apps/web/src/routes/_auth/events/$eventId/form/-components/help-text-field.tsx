import { Button } from "@bmc/ui/components/button";
import { PlusIcon } from "lucide-react";
import { useState } from "react";

import { TextAreaField } from "@/components/form/text-area-field";

// Most questions need no help text, so its field waits to be asked for.
export const HelpTextField = ({ startsShown }: { startsShown: boolean }) => {
  const [isShown, setIsShown] = useState(startsShown);

  const show = () => {
    setIsShown(true);
  };

  if (isShown) {
    return <TextAreaField autoFocus={!startsShown} label="Help text" />;
  }

  return (
    <Button
      className="-ml-2.5 self-start"
      onClick={show}
      type="button"
      variant="ghost"
    >
      <PlusIcon aria-hidden="true" />
      Add help text
    </Button>
  );
};
