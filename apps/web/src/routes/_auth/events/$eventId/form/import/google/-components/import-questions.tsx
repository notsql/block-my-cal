import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Working } from "../../-components/working";
import { ConnectGoogle } from "./connect-google";
import { formTokenQuery } from "./form-token";
import { ImportForm } from "./import-form";

export const ImportQuestions = ({ eventId }: { eventId: string }) => {
  const token = useQuery(formTokenQuery);
  const [attempt, setAttempt] = useState(0);

  // Starts over at the picker, with a token that has not run out meanwhile.
  const chooseAnother = () => {
    setAttempt((current) => current + 1);
    token.refetch();
  };

  if (token.isFetching) {
    return <Working message="Opening Google Drive…" />;
  }

  if (!token.data) {
    return <ConnectGoogle eventId={eventId} />;
  }

  return (
    <ImportForm
      eventId={eventId}
      key={attempt}
      onChooseAnother={chooseAnother}
      token={token.data}
    />
  );
};
