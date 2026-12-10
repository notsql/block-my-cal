import type { Step } from "./setup-step";
import { SetupStep } from "./setup-step";

// What a new organiser does next, ticked from the event's real data.
export const SetupChecklist = ({
  hostCount,
  teamCount,
}: {
  hostCount: number;
  teamCount: number;
}) => {
  const steps: Step[] = [
    {
      title: "Add the teams guests choose from",
      description: "Guests pick every team they would like to meet.",
      done: teamCount > 0,
    },
    {
      title: "Invite your hosts",
      description: "Hosts join free and mark the hours they can interview.",
      done: hostCount > 0,
    },
    {
      title: "Open for bookings",
      description: "Guests can book once the event is open.",
      done: false,
    },
  ];

  return (
    <section aria-labelledby="setup-heading" className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold" id="setup-heading">
        Get ready to open
      </h2>
      <ol className="flex flex-col rounded-xl border">
        {steps.map((step) => (
          <SetupStep key={step.title} step={step} />
        ))}
      </ol>
    </section>
  );
};
