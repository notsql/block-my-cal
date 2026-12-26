import type { EventSettings } from "@bmc/models/event";
import {
  EventAccess,
  eventSettingsShape,
  withEventRules,
} from "@bmc/models/event";
import { z } from "zod";

const SEPARATORS = /[\s,;]+/u;

// The addresses and domains typed, tidied as the server keeps them.
export const parseAllowedEmails = (text: string): string[] => [
  ...new Set(
    text
      .toLowerCase()
      .split(SEPARATORS)
      .filter((entry) => entry !== "")
  ),
];

const isAllowedEmail = (entry: string): boolean =>
  eventSettingsShape.allowedEmails.safeParse([entry]).success;

// An invite-only event hides the list, so an entry nobody can see must not stop the save.
export const settingsToSave = (settings: EventSettings): EventSettings =>
  settings.access === EventAccess.InviteOnly
    ? {
        ...settings,
        allowedEmails: settings.allowedEmails?.filter(isAllowedEmail),
      }
    : settings;

// The event's own rules, but what is wrong with an entry is said of the whole list, by name.
const allowedEmailsRule = z
  .array(z.string())
  .superRefine((entries, context) => {
    const issue =
      eventSettingsShape.allowedEmails.safeParse(entries).error?.issues[0];

    if (issue === undefined) {
      return;
    }

    const bad = entries[Number(issue.path[0])];

    context.addIssue({
      code: "custom",
      message:
        bad === undefined
          ? issue.message
          : `Check "${bad}": use an address like name@example.com or a domain like @example.com`,
    });
  });

export const settingsFormSchema = z.preprocess(
  settingsToSave,
  withEventRules(
    z.object({
      ...eventSettingsShape,
      allowedEmails: allowedEmailsRule.optional(),
    })
  )
);
