import { useQuery } from "@tanstack/react-query";

import { ListFailed } from "@/components/list-failed";
import { ListLoading } from "@/components/list-loading";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { AnswerRows } from "./answer-rows";
import { groupAnswers } from "./group-answers";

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

  const { groups, loose } = groupAnswers(form, answers.data);

  return (
    <div className="flex flex-col gap-10">
      {loose.length === 0 ? null : <AnswerRows answers={loose} />}
      {groups.map((group) => (
        <div className="flex flex-col gap-5" key={group.id}>
          <h4 className="text-base font-semibold wrap-break-word">
            {group.label}
          </h4>
          <AnswerRows answers={group.answers} />
        </div>
      ))}
    </div>
  );
};
