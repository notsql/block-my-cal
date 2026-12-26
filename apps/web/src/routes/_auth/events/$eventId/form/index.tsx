import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { ListFailed } from "@/components/list-failed";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { FormBuilder } from "./-components/form-builder";
import { FormLoading } from "./-components/form-loading";

// Everyone running the event can edit its form, hosts included.
const FormPage = () => {
  const { eventId } = Route.useParams();
  const event = useQuery(orpc.event.get.queryOptions({ input: { eventId } }));
  const form = useQuery({
    ...orpc.form.get.queryOptions({ input: { eventId } }),
    meta: { showsOwnError: true },
  });

  const retry = () => {
    form.refetch();
  };

  if (form.data === undefined && form.isError) {
    return (
      <ListFailed
        message={errorMessage(form.error, "We couldn't load the form.")}
        onRetry={retry}
        retrying={form.isFetching}
      />
    );
  }

  if (event.data === undefined || form.data === undefined) {
    return <FormLoading />;
  }

  return <FormBuilder event={event.data} items={form.data} />;
};

export const Route = createFileRoute("/_auth/events/$eventId/form/")({
  component: FormPage,
});
