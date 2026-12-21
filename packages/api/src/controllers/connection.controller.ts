import {
  connectorKindSchema,
  linkConnectionSchema,
} from "@bmc/models/connector";
import { z } from "zod";

import { connectorServices } from "../connectors/registry";
import { organiserProcedure } from "../index";
import { idSchema } from "../lib/id";
import {
  listConnections,
  unlinkConnection,
} from "../services/connection.service";

const eventIdInput = z.object({ eventId: idSchema("evt") });

// Organisers only: a connection runs through an organiser's own Google login.
export const connectionController = {
  list: organiserProcedure
    .input(eventIdInput)
    .handler(
      async ({ context }) =>
        await listConnections(context.db, context.member.eventId)
    ),
  link: organiserProcedure
    .input(eventIdInput.and(linkConnectionSchema))
    .handler(async ({ context, input }) => {
      await connectorServices[input.kind].link(context.db, {
        eventId: context.member.eventId,
        input,
        now: new Date(),
        userId: context.session.user.id,
      });
    }),
  unlink: organiserProcedure
    .input(eventIdInput.extend({ kind: connectorKindSchema }))
    .handler(async ({ context, input }) => {
      await unlinkConnection(context.db, context.member.eventId, input.kind);
    }),
};
