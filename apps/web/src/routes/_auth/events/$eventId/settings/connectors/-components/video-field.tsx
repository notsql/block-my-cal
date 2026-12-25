import type { VideoProvider } from "@bmc/models/video";
import { FieldError, FieldLegend, FieldSet } from "@bmc/ui/components/field";
import { RadioGroup } from "@bmc/ui/components/radio-group";

import { fieldMessages } from "@/components/form/field-messages";
import { useFieldContext } from "@/components/form/form-context";

import type { VideoChoice } from "./video-choices";
import { VideoOption } from "./video-option";

// Where people join. Unlike a ChoiceField, a service is also connected from its option.
export const VideoField = ({
  choices,
  disabled,
  eventId,
}: {
  choices: VideoChoice[];
  disabled: boolean;
  eventId: string;
}) => {
  const field = useFieldContext<VideoProvider>();
  const messages = fieldMessages(field.state.meta.errors);
  const handleChange = (value: unknown) => {
    const picked = choices.find((choice) => choice.value === value);

    if (picked !== undefined) {
      field.handleChange(picked.value);
    }
  };

  return (
    <FieldSet>
      <FieldLegend variant="label">Where people join</FieldLegend>
      <RadioGroup
        className="gap-2"
        name={field.name}
        onValueChange={handleChange}
        value={field.state.value}
      >
        {choices.map((choice) => (
          <VideoOption
            choice={choice}
            disabled={disabled}
            eventId={eventId}
            id={`${field.name}-${choice.value}`}
            key={choice.value}
          />
        ))}
      </RadioGroup>
      <FieldError errors={messages} />
    </FieldSet>
  );
};
