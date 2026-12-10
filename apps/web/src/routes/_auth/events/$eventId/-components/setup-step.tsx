import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@bmc/ui/components/item";
import { Link } from "@tanstack/react-router";
import { CircleCheckIcon, CircleIcon } from "lucide-react";

export interface Step {
  description: string;
  done: boolean;
  title: string;
  to?: "/events/$eventId/hosts" | "/events/$eventId/teams";
}

export const SetupStep = ({
  eventId,
  step,
}: {
  eventId: string;
  step: Step;
}) => (
  <Item render={<li />} size="sm">
    <ItemMedia>
      {step.done ? (
        <CircleCheckIcon aria-hidden="true" className="text-primary size-5" />
      ) : (
        <CircleIcon
          aria-hidden="true"
          className="text-muted-foreground size-5"
        />
      )}
    </ItemMedia>
    <ItemContent>
      <ItemTitle
        className={step.done ? "text-muted-foreground line-through" : ""}
      >
        {step.to === undefined ? (
          step.title
        ) : (
          <Link
            className="underline-offset-4 hover:underline"
            params={{ eventId }}
            to={step.to}
          >
            {step.title}
          </Link>
        )}
      </ItemTitle>
      <ItemDescription>{step.description}</ItemDescription>
    </ItemContent>
    <span className="sr-only">{step.done ? "Done" : "To do"}</span>
  </Item>
);
