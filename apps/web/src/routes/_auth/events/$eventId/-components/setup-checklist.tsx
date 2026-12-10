import { hostsDescription } from "./setup-copy";
import type { Step } from "./setup-step";
import { SetupStep } from "./setup-step";

// What a new organiser does next, ticked from the event's real data.
export const SetupChecklist = ({
  eventId,
  hostCount,
  teamCount,
  unplacedHostCount,
}: {
  eventId: string;
  hostCount: number;
  teamCount: number;
  unplacedHostCount: number;
}) => {
  const steps: Step[] = [
    {
      title: "Add the teams guests choose from",
      description: "Guests pick every team they would like to meet.",
      done: teamCount > 0,
      to: "/events/$eventId/teams",
    },
    {
      title: "Invite your hosts",
      description: hostsDescription(unplacedHostCount),
      done: hostCount > 0 && unplacedHostCount === 0,
      to: "/events/$eventId/hosts",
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
          <SetupStep eventId={eventId} key={step.title} step={step} />
        ))}
      </ol>
    </section>
  );
};
