import type { Session } from "@bmc/auth";
import { z } from "zod";

import { protectedProcedure } from "../index";
import { idSchema } from "../lib/id";
import type { SignIn } from "../services/account.service";
import {
  deleteAccount,
  previewDeletion,
} from "../services/account-deletion.service";
import { listLogins, unlinkLogin } from "../services/login.service";

const signInOf = ({ session, user }: Session): SignIn => ({
  sessionId: session.id,
  userId: user.id,
});

export const accountController = {
  logins: protectedProcedure.handler(
    async ({ context }) =>
      await listLogins(context.db, signInOf(context.session))
  ),
  unlink: protectedProcedure
    .input(z.object({ accountId: idSchema("acc") }))
    .handler(async ({ context, input }) => {
      await unlinkLogin(context.db, {
        accountId: input.accountId,
        signIn: signInOf(context.session),
      });
    }),
  deletion: protectedProcedure.handler(
    async ({ context }) =>
      await previewDeletion(context.db, signInOf(context.session))
  ),
  delete: protectedProcedure
    .input(z.object({ email: z.string() }))
    .handler(async ({ context, input }) => {
      await deleteAccount(context.db, {
        email: input.email,
        now: new Date(),
        signIn: signInOf(context.session),
      });
    }),
};
