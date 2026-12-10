import type { EventSettings } from "@bmc/models/event";
import { EventFormat, EventMode, eventSettingsSchema } from "@bmc/models/event";
import { Alert, AlertDescription } from "@bmc/ui/components/alert";
import { buttonVariants } from "@bmc/ui/components/button";
import {
  FieldGroup,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from "@bmc/ui/components/field";
import { revalidateLogic } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import type { FormEvent } from "react";
import { toast } from "sonner";

import { useAppForm } from "@/components/form/use-app-form";
import { orpc } from "@/utils/orpc";

import { DeadlineField } from "./deadline-field";
import { EventDatesField } from "./event-dates-field";
import {
  ACCESS_CHOICES,
  eventDefaults,
  FORMAT_CHOICES,
  MODE_CHOICES,
} from "./event-form-options";
import { MoreSettings } from "./more-settings";
import { SlotLengthField } from "./slot-length-field";

const COULD_NOT_CREATE =
  "We couldn't create the event. Check your connection and try again.";

const browserTimeZone = (): string =>
  Intl.DateTimeFormat().resolvedOptions().timeZone;

const selectFormat = (state: { values: EventSettings }): EventFormat =>
  state.values.format;
const selectMode = (state: { values: EventSettings }): EventMode =>
  state.values.mode;

export const CreateEventForm = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const createEvent = useMutation(
    orpc.event.create.mutationOptions({
      onSuccess: async (created) => {
        await queryClient.invalidateQueries({
          queryKey: orpc.event.list.key(),
        });
        toast.success(`${created.name} is ready`);
        navigate({ to: "/events" });
      },
    })
  );

  const form = useAppForm({
    defaultValues: eventDefaults(browserTimeZone()),
    validationLogic: revalidateLogic(),
    validators: { onDynamic: eventSettingsSchema },
    onSubmit: async ({ value }) => {
      await createEvent.mutateAsync(value).catch(() => undefined);
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    form.handleSubmit();
  };
  const clearDeadlineUnlessBulk = ({ value }: { value: EventMode }) => {
    form.setFieldValue("bulkDeadline", value === EventMode.Bulk ? "" : null);
  };
  const dropRoomWhenOnline = ({ value }: { value: EventFormat }) => {
    if (value === EventFormat.Online) {
      form.setFieldValue("requireRoom", false);
    }
  };

  return (
    <form className="flex flex-col gap-8" noValidate onSubmit={handleSubmit}>
      <form.AppForm>
        <FieldSet>
          <FieldLegend className="text-lg font-semibold">Event</FieldLegend>
          <FieldGroup className="gap-6">
            <form.AppField name="name">
              {(field) => (
                <field.TextField
                  description="Guests see this on the booking page."
                  label="Event name"
                />
              )}
            </form.AppField>
            <form.AppField name="startsOn">
              {() => <EventDatesField />}
            </form.AppField>
            {/* Registered so its errors reach the dates field above. */}
            <form.AppField name="endsOn">{() => null}</form.AppField>
          </FieldGroup>
        </FieldSet>

        <FieldSeparator />

        <FieldSet>
          <FieldLegend className="text-lg font-semibold">
            Interviews
          </FieldLegend>
          <FieldGroup className="gap-6">
            <form.AppField name="slotMinutes">
              {() => <SlotLengthField />}
            </form.AppField>
            <form.AppField
              listeners={{ onChange: dropRoomWhenOnline }}
              name="format"
            >
              {(field) => (
                <field.ChoiceField
                  choices={FORMAT_CHOICES}
                  columns={3}
                  label="Format"
                />
              )}
            </form.AppField>
          </FieldGroup>
        </FieldSet>

        <FieldSeparator />

        <FieldSet>
          <FieldLegend className="text-lg font-semibold">Booking</FieldLegend>
          <FieldGroup className="gap-6">
            <form.AppField name="access">
              {(field) => (
                <field.ChoiceField
                  choices={ACCESS_CHOICES}
                  label="Who can book"
                />
              )}
            </form.AppField>
            <form.AppField
              listeners={{ onChange: clearDeadlineUnlessBulk }}
              name="mode"
            >
              {(field) => (
                <field.ChoiceField
                  choices={MODE_CHOICES}
                  label="When meetings are drafted"
                />
              )}
            </form.AppField>
            {/* Always registered, so its errors land even when bulk is picked late. */}
            <form.AppField name="bulkDeadline">
              {() => (
                <form.Subscribe selector={selectMode}>
                  {(mode) =>
                    mode === EventMode.Bulk ? <DeadlineField /> : null
                  }
                </form.Subscribe>
              )}
            </form.AppField>
            <form.AppField name="timeZone">
              {(field) => (
                <field.TimeZoneField
                  description="Every date and time in this event uses it."
                  label="Time zone"
                />
              )}
            </form.AppField>
          </FieldGroup>
        </FieldSet>

        <MoreSettings>
          <form.AppField name="hostsPerTeam">
            {(field) => (
              <field.NumberField
                description="How many of each chosen team's hosts sit on a panel."
                label="Hosts per team"
              />
            )}
          </form.AppField>
          <form.AppField name="groupCap">
            {(field) => (
              <field.NumberField
                description="More than one makes a group interview."
                label="Guests per meeting"
              />
            )}
          </form.AppField>
          <form.AppField name="maxTeams">
            {(field) => (
              <field.NumberField
                description="Leave empty to let guests pick any number."
                label="Teams a guest can pick"
                placeholder="No limit"
              />
            )}
          </form.AppField>
          <form.Subscribe selector={selectFormat}>
            {(format) =>
              format === EventFormat.Online ? null : (
                <form.AppField name="requireRoom">
                  {(field) => (
                    <field.SwitchField
                      description="Slots with no free room are not offered."
                      label="Every meeting needs a room"
                    />
                  )}
                </form.AppField>
              )
            }
          </form.Subscribe>
          <form.AppField name="autoReassign">
            {(field) => (
              <field.SwitchField
                description="When a host drops out, find a new host or time on its own. When off, the meeting is flagged for you."
                label="Fix meetings automatically"
              />
            )}
          </form.AppField>
        </MoreSettings>

        {createEvent.isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              {createEvent.error.message || COULD_NOT_CREATE}
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="bg-background/95 sticky bottom-0 -mx-5 flex items-center justify-end gap-3 border-t px-5 py-4 backdrop-blur sm:-mx-8 sm:px-8">
          <Link
            className={buttonVariants({ variant: "ghost", className: "h-10" })}
            to="/events"
          >
            Cancel
          </Link>
          <form.SubmitButton label="Create event" pendingLabel="Creating…" />
        </div>
      </form.AppForm>
    </form>
  );
};
