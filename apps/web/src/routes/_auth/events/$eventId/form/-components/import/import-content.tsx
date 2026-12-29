import { ImportQuestions } from "./google/import-questions";
import type { GoogleImport } from "./google/use-google-import";
import { ImportLink } from "./import-link";
import { ImportSource } from "./import-source";

// What the import dialog holds for each source.
export const ImportContent = ({
  eventId,
  google,
  onClose,
  source,
}: {
  eventId: string;
  google: GoogleImport;
  onClose: () => void;
  source: ImportSource;
}) =>
  source === ImportSource.Link ? (
    <ImportLink eventId={eventId} onClose={onClose} />
  ) : (
    <ImportQuestions eventId={eventId} google={google} onClose={onClose} />
  );
