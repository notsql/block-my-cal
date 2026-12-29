import { useQuery } from "@tanstack/react-query";

import { AnswerGroups } from "@/components/booking/answer-groups";
import { ListFailed } from "@/components/list-failed";
import { ListLoading } from "@/components/list-loading";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

// Every question on the form with what one guest answered, under the form's sections.
export const AnswersList = ({
  eventId,
  guestId,
}: {
  eventId: string;
  guestId: string;
}) => {
  const answers = useQuery({
    ...orpc.guest.answers.queryOptions({ input: { eventId, guestId } }),
    // The guest can change their answers at any time, so each look asks again.
    staleTime: 0,
    meta: { showsOwnError: true },
  });
  const { data: form } = useQuery(
    orpc.form.get.queryOptions({ input: { eventId } })
  );

  const retry = () => {
    answers.refetch();
  };

  if (answers.data === undefined && answers.isError) {
    return (
      <ListFailed
        message={errorMessage(answers.error, "We couldn't load the answers.")}
        onRetry={retry}
        retrying={answers.isFetching}
      />
    );
  }

  if (answers.data === undefined || form === undefined) {
    return <ListLoading />;
  }

  return <AnswerGroups answers={answers.data} form={form} />;
};
