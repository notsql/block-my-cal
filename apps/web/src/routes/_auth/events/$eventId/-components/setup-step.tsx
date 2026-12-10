import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@bmc/ui/components/item";
import { CircleCheckIcon, CircleIcon } from "lucide-react";

export interface Step {
  description: string;
  done: boolean;
  title: string;
}

export const SetupStep = ({ step }: { step: Step }) => (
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
        {step.title}
      </ItemTitle>
      <ItemDescription>{step.description}</ItemDescription>
    </ItemContent>
    <span className="sr-only">{step.done ? "Done" : "To do"}</span>
  </Item>
);
