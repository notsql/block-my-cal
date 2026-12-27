import { createFileRoute } from "@tanstack/react-router";

import { ImportQuestions } from "./-components/import-questions";

const ImportGooglePage = () => {
  const { eventId } = Route.useParams();

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-lg font-semibold">Import questions</h2>
      <ImportQuestions eventId={eventId} />
    </div>
  );
};

export const Route = createFileRoute(
  "/_auth/events/$eventId/form/import/google/"
)({
  ssr: false,
  component: ImportGooglePage,
});
