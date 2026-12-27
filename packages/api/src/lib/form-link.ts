import type { ImportedForm } from "@bmc/models/imported-form";

import { readGoogleForm } from "./google-form/read";
import { parseFormLink as parseMicrosoftLink } from "./microsoft-form/link";
import { readMicrosoftForm } from "./microsoft-form/read";

// Reads the public form behind a link, from whichever service it is.
export const readFormLink = async (url: string): Promise<ImportedForm> => {
  if (parseMicrosoftLink(url) !== null) {
    return await readMicrosoftForm(url);
  }

  // Refuses a link that is neither service's.
  return await readGoogleForm(url);
};
