import { useMutation, useQuery } from "@tanstack/react-query";

import { formTokenQuery } from "./form-token";
import { readGoogleForm } from "./google-form";

// One form's way in from Google Drive: picked in Google's picker, then read. It is kept outside
// the dialog, which gives way to the picker.
export const useGoogleImport = (enabled: boolean) => {
  const token = useQuery({ ...formTokenQuery, enabled });
  const read = useMutation({
    mutationFn: async ({
      formId,
      token: by,
    }: {
      formId: string;
      token: string;
    }) => await readGoogleForm(formId, by),
    // Being offline is a failure to show, not a reason to wait.
    networkMode: "always",
  });

  // Starts over at the picker, with a token that has not run out meanwhile.
  const chooseAnother = () => {
    read.reset();
    token.refetch();
  };

  return {
    chooseAnother,
    isOpening: token.isFetching,
    // What Google's picker opens with; null while there is no picker to open.
    pickerToken:
      enabled && !token.isFetching && read.isIdle ? (token.data ?? null) : null,
    read,
  };
};

export type GoogleImport = ReturnType<typeof useGoogleImport>;
