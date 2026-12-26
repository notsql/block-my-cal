import { cn } from "@bmc/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";

import { answerText } from "@/components/booking/form-answers";
import { ListFailed } from "@/components/list-failed";
import { ListLoading } from "@/components/list-loading";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

// Every question on the form with what one guest answered.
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

  if (answers.data === undefined) {
    return <ListLoading />;
  }

  return (
    <dl className="flex flex-col gap-4">
      {answers.data.map(({ itemId, label, value }) => (
        <div className="flex flex-col gap-0.5" key={itemId}>
          <dt className="font-medium wrap-break-word">{label}</dt>
          <dd
            className={cn(
              "wrap-break-word whitespace-pre-line",
              value === null && "text-muted-foreground"
            )}
          >
            {value === null ? "No answer" : answerText(value)}
          </dd>
        </div>
      ))}
    </dl>
  );
};
