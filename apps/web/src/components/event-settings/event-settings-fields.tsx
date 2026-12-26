import type { EventSettings } from "@bmc/models/event";
import { EventAccess, EventFormat, EventMode } from "@bmc/models/event";
import {
  FieldGroup,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from "@bmc/ui/components/field";

import type { ReactNode } from "react";

import { withForm } from "@/components/form/use-app-form";

import { AllowedEmailsField } from "./allowed-emails-field";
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

const selectFormat = (state: { values: EventSettings }): EventFormat =>
  state.values.format;
const selectMode = (state: { values: EventSettings }): EventMode =>
  state.values.mode;

const selectAccess = (state: { values: EventSettings }): EventAccess =>
  state.values.access;
const selectHasList = (state: { values: EventSettings }): boolean =>
  (state.values.allowedEmails ?? []).length > 0;

// Every event setting, shared by Create and Settings so the two never drift apart.
export const EventSettingsFields = withForm({
  defaultValues: eventDefaults(""),
  // Create tucks the rarer settings away; Settings shows them all.
  props: { showAll: false, panelsEnd: null as ReactNode },
  render: ({ form, panelsEnd, showAll }) => {
    const clearDeadlineUnlessBulk = ({ value }: { value: EventMode }) => {
      form.setFieldValue("bulkDeadline", value === EventMode.Bulk ? "" : null);
    };
    const dropRoomWhenOnline = ({ value }: { value: EventFormat }) => {
      if (value === EventFormat.Online) {
        form.setFieldValue("requireRoom", false);
      }
    };

    const extras = (
      <>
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
      </>
    );

    const emailRules = (
      <>
        <form.AppField name="allowedEmails">
          {() => <AllowedEmailsField />}
        </form.AppField>
        <form.Subscribe selector={selectHasList}>
          {(hasList) => (
            <form.AppField name="verifyEmail">
              {(field) => (
                <field.SwitchField
                  alwaysOn={hasList}
                  description={
                    hasList
                      ? "Always on when you limit who can book."
                      : "Guests enter a code we email them before they book."
                  }
                  label="Verify emails"
                />
              )}
            </form.AppField>
          )}
        </form.Subscribe>
      </>
    );

    return (
      <>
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

        <FieldSeparator className="-mx-5 sm:-mx-8 md:mx-0" />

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

        <FieldSeparator className="-mx-5 sm:-mx-8 md:mx-0" />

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
            {showAll ? (
              <form.Subscribe selector={selectAccess}>
                {(access) => (access === EventAccess.Open ? emailRules : null)}
              </form.Subscribe>
            ) : null}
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

        {showAll ? (
          <>
            <FieldSeparator className="-mx-5 sm:-mx-8 md:mx-0" />
            <FieldSet>
              <FieldLegend className="text-lg font-semibold">
                Panels
              </FieldLegend>
              <FieldGroup className="gap-6">
                {extras}
                {panelsEnd}
              </FieldGroup>
            </FieldSet>
          </>
        ) : (
          <MoreSettings>{extras}</MoreSettings>
        )}
      </>
    );
  },
});
