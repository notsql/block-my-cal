import { formMessageSchema } from "@bmc/models/event";
import { formItemSchema, MAX_LABEL_LENGTH } from "@bmc/models/form-item";
import { z } from "zod";

import { eventProcedure, syncsEventSheet } from "../index";
import { readFormLink } from "../lib/form-link";
import { idSchema } from "../lib/id";
import { setFormMessage } from "../services/event.service";
import {
  createFormItem,
  importFormItems,
  listForm,
  moveFormItem,
  removeFormItem,
  updateFormItem,
} from "../services/form.service";

const MAX_IMPORTED_ITEMS = 500;
const MAX_LINK_LENGTH = 2000;

const eventIdInput = z.object({ eventId: idSchema("evt") });

const itemInput = eventIdInput.extend({ itemId: idSchema("itm") });

export const formController = {
  get: eventProcedure
    .input(eventIdInput)
    .handler(
      async ({ context }) => await listForm(context.db, context.member.eventId)
    ),
  create: eventProcedure
    .use(syncsEventSheet)
    .input(
      eventIdInput
        // Null for the very start; left out for the end.
        .extend({ afterId: idSchema("itm").nullable().optional() })
        .and(formItemSchema)
    )
    .handler(
      async ({ context, input: { afterId, eventId: _eventId, ...settings } }) =>
        await createFormItem(context.db, {
          eventId: context.member.eventId,
          afterId,
          settings,
        })
    ),
  import: eventProcedure
    .use(syncsEventSheet)
    .input(
      eventIdInput
        .extend({
          // It can become a section's title, so it follows the same limit.
          title: z.string().trim().min(1).max(MAX_LABEL_LENGTH),
          items: z.array(formItemSchema).max(MAX_IMPORTED_ITEMS),
          message: formMessageSchema.min(1).optional(),
        })
        .refine(
          ({ items, message }) => items.length > 0 || message !== undefined,
          "Choose something to import"
        )
    )
    .handler(
      async ({ context, input }) =>
        await importFormItems(context.db, {
          eventId: context.member.eventId,
          items: input.items,
          message: input.message,
          title: input.title,
        })
    ),
  readLink: eventProcedure
    .input(
      eventIdInput.extend({
        url: z.string().trim().min(1).max(MAX_LINK_LENGTH),
      })
    )
    .handler(async ({ input }) => await readFormLink(input.url)),
  update: eventProcedure
    .use(syncsEventSheet)
    .input(itemInput.and(formItemSchema))
    .handler(
      async ({ context, input: { itemId, eventId: _eventId, ...settings } }) =>
        await updateFormItem(context.db, {
          eventId: context.member.eventId,
          itemId,
          settings,
        })
    ),
  remove: eventProcedure
    .use(syncsEventSheet)
    .input(itemInput)
    .handler(async ({ context, input }) => {
      await removeFormItem(context.db, {
        eventId: context.member.eventId,
        itemId: input.itemId,
      });
    }),
  move: eventProcedure
    .use(syncsEventSheet)
    .input(itemInput.extend({ afterId: idSchema("itm").nullable() }))
    .handler(
      async ({ context, input }) =>
        await moveFormItem(context.db, {
          eventId: context.member.eventId,
          itemId: input.itemId,
          afterId: input.afterId,
        })
    ),
  setMessage: eventProcedure
    .input(eventIdInput.extend({ message: formMessageSchema }))
    .handler(
      async ({ context, input }) =>
        await setFormMessage(context.db, {
          eventId: context.member.eventId,
          message: input.message,
        })
    ),
};
