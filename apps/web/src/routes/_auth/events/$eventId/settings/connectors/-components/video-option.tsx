import {
  Field,
  FieldContent,
  FieldDescription,
  FieldTitle,
} from "@bmc/ui/components/field";
import { Item } from "@bmc/ui/components/item";
import { Label } from "@bmc/ui/components/label";
import { RadioGroupItem } from "@bmc/ui/components/radio-group";
import { cn } from "@bmc/ui/lib/utils";

import { ConnectorLogo } from "./connector-logo";
import { ConnectorTile } from "./connector-tile";
import { NeedsReconnectingBadge } from "./needs-reconnecting-badge";
import type { VideoChoice } from "./video-choices";
import { VideoServiceActions } from "./video-service-actions";

// One way to join. Its buttons sit beside the label, not in it: a click anywhere in a label
// also picks its radio.
export const VideoOption = ({
  choice,
  disabled,
  eventId,
  id,
}: {
  choice: VideoChoice;
  // The event has no video calls. A choice can also be unavailable by itself.
  disabled: boolean;
  eventId: string;
  id: string;
}) => {
  const unavailable = disabled || choice.disabled === true;
  const broken = Boolean(choice.service?.linked?.brokenAt);

  return (
    <Item
      className={cn(
        "has-data-checked:border-primary/30 has-data-checked:bg-primary/5 gap-0 p-0",
        !unavailable && "hover:bg-muted/50"
      )}
      variant="outline"
    >
      <Label className="min-w-0 flex-1 p-3" htmlFor={id}>
        <Field
          className="min-w-0"
          data-disabled={unavailable}
          orientation="horizontal"
        >
          <RadioGroupItem
            className="self-center"
            disabled={unavailable}
            id={id}
            value={choice.value}
          />
          <div className={cn("self-center", unavailable && "opacity-50")}>
            {choice.service === undefined ? (
              <ConnectorTile>
                <choice.icon
                  aria-hidden="true"
                  className="text-muted-foreground size-5"
                />
              </ConnectorTile>
            ) : (
              <ConnectorLogo kind={choice.service.kind} />
            )}
          </div>
          <FieldContent className="min-w-0 self-center">
            <FieldTitle className="flex-wrap">
              {choice.label}
              {broken ? <NeedsReconnectingBadge /> : null}
            </FieldTitle>
            <FieldDescription className="wrap-anywhere">
              {choice.description}
            </FieldDescription>
          </FieldContent>
        </Field>
      </Label>
      {choice.service === undefined ? null : (
        <VideoServiceActions
          disabled={disabled}
          eventId={eventId}
          service={choice.service}
        />
      )}
    </Item>
  );
};
