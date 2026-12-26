import { formMessageSchema } from "@bmc/models/event";
import { formItemSchema } from "@bmc/models/form-item";
import { z } from "zod";

import { eventProcedure } from "../index";
import { idSchema } from "../lib/id";
import { setFormMessage } from "../services/event.service";
import {
  createFormItem,
  listForm,
  moveFormItem,
  removeFormItem,
  updateFormItem,
} from "../services/form.service";

const eventIdInput = z.object({ eventId: idSchema("evt") });

const itemInput = eventIdInput.extend({ itemId: idSchema("itm") });

export const formController = {
  get: eventProcedure
    .input(eventIdInput)
    .handler(
      async ({ context }) => await listForm(context.db, context.member.eventId)
    ),
  create: eventProcedure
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
  update: eventProcedure.input(itemInput.and(formItemSchema)).handler(
    async ({ context, input: { itemId, eventId: _eventId, ...settings } }) =>
      await updateFormItem(context.db, {
        eventId: context.member.eventId,
        itemId,
        settings,
      })
  ),
  remove: eventProcedure
    .input(itemInput)
    .handler(async ({ context, input }) => {
      await removeFormItem(context.db, {
        eventId: context.member.eventId,
        itemId: input.itemId,
      });
    }),
  move: eventProcedure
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
