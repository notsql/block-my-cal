import {
  connectorKindSchema,
  linkConnectionSchema,
} from "@bmc/models/connector";
import { z } from "zod";

import { findPickerLogin } from "../connectors/microsoft-excel/service";
import { connectorServices } from "../connectors/registry";
import { eventProcedure } from "../index";
import { idSchema } from "../lib/id";
import {
  listConnections,
  unlinkConnection,
} from "../services/connection.service";

const eventIdInput = z.object({ eventId: idSchema("evt") });

// A connection runs through the Google or Microsoft login of the member who links it.
export const connectionController = {
  list: eventProcedure
    .input(eventIdInput)
    .handler(
      async ({ context }) =>
        await listConnections(context.db, context.member.eventId)
    ),
  // What the browser needs to sign in to Microsoft's file picker as the connected account.
  microsoftPicker: eventProcedure
    .input(eventIdInput)
    .handler(async ({ context }) => ({
      clientId: context.microsoftClientId,
      loginHint: await findPickerLogin(context.db, context.session.user.id),
    })),
  link: eventProcedure
    .input(eventIdInput.and(linkConnectionSchema))
    .handler(async ({ context, input }) => {
      await connectorServices[input.kind].link(context.db, {
        eventId: context.member.eventId,
        input,
        now: new Date(),
        userId: context.session.user.id,
      });
    }),
  unlink: eventProcedure
    .input(eventIdInput.extend({ kind: connectorKindSchema }))
    .handler(async ({ context, input }) => {
      await unlinkConnection(context.db, context.member.eventId, input.kind);
    }),
};
