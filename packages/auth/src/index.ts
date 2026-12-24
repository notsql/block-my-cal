import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import * as schema from "@bmc/db/schema/auth";
import { AUTH_ID_PREFIXES, AuthProvider } from "@bmc/models/auth";
import { PREFERENCE_FIELDS } from "@bmc/models/user";
import { APIError } from "better-auth/api";
import { betterAuth } from "better-auth/minimal";

import type { AuthEmails } from "./auth-emails";
import {
  emailCodes,
  guardEmailCodes,
  reportFailedSends,
  UNUSED_CODE_PATHS,
} from "./email-codes";
import { microsoftRefresh } from "./microsoft";
import { MAX_NAME_LENGTH, providerName } from "./provider-name";

export type { AuthEmails } from "./auth-emails";

// Password sign-in and sign-up are off by default, but these routes still work on a password
// stored before notcal dropped them.
const PASSWORD_PATHS = [
  "/change-password",
  "/verify-password",
  "/request-password-reset",
  "/reset-password",
];

// account.unlink in @bmc/api has rules this route would go round. /delete-user is off by default.
const UNLINK_PATH = "/unlink-account";

// A database hook that refuses a user row whose name is too long; returning nothing lets it through.
const checkName = (user: { name?: string }): Promise<void> => {
  if (user.name !== undefined && user.name.length > MAX_NAME_LENGTH) {
    return Promise.reject(
      new APIError("BAD_REQUEST", {
        message: `Keep your name under ${MAX_NAME_LENGTH} characters`,
      })
    );
  }

  return Promise.resolve();
};

export interface AuthConfig {
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  CORS_ORIGIN: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  MICROSOFT_CLIENT_ID: string;
  MICROSOFT_CLIENT_SECRET: string;
}

export const createAuth = (
  env: AuthConfig,
  database: Database,
  emails: AuthEmails
) =>
  betterAuth({
    database: drizzleAdapter(database, {
      provider: "pg",
      schema,
    }),
    trustedOrigins: [env.CORS_ORIGIN],
    // A callback whose state is lost has no error URL of its own to go back to.
    onAPIError: { errorURL: `${env.CORS_ORIGIN}/login` },
    // People sign in with Google and Microsoft, and organisers link them for calendars and calls.
    socialProviders: {
      [AuthProvider.Google]: {
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        // Calendar jobs run after the organiser has gone, so they need a refresh token, which
        // Google only returns on a consent screen.
        accessType: "offline",
        prompt: "consent",
        // Only the redirect flow signs anyone in, never an ID token sent by the client.
        disableIdTokenSignIn: true,
        mapProfileToUser: (profile) => ({
          // notcal draws its own avatars, so Google's picture is never stored.
          image: undefined,
          name: providerName(profile),
        }),
      },
      [AuthProvider.Microsoft]: {
        clientId: env.MICROSOFT_CLIENT_ID,
        clientSecret: env.MICROSOFT_CLIENT_SECRET,
        // Work, school and personal accounts alike.
        tenantId: "common",
        refreshAccessToken: microsoftRefresh({
          clientId: env.MICROSOFT_CLIENT_ID,
          clientSecret: env.MICROSOFT_CLIENT_SECRET,
        }),
        prompt: "select_account",
        disableProfilePhoto: true,
        disableIdTokenSignIn: true,
        mapProfileToUser: (profile) => {
          // Microsoft often leaves the email out; the sign-in name is the address.
          const email = profile.email ?? profile.preferred_username;

          return {
            email,
            // A tenant's admin controls the claims that say it is verified.
            emailVerified: false,
            name: providerName({ name: profile.name, email }),
          };
        },
      },
    },
    // Each mapProfileToUser above names what it returns, so no provider profile can set these.
    user: { additionalFields: PREFERENCE_FIELDS },
    account: {
      encryptOAuthTokens: true,
      // Connector jobs run on the stored tokens; a sign-in's tokens may lack their scopes or a
      // refresh token, so only explicit linking replaces them.
      updateAccountOnSignIn: false,
      // The calendar can belong to a different address from the one the organiser signs in with.
      accountLinking: {
        allowDifferentEmails: true,
        // Microsoft addresses always count as unverified, so linking refuses them otherwise.
        trustedProviders: [AuthProvider.Microsoft],
        // Only a signed-in organiser can link; a matching address alone must never let anyone in.
        disableImplicitLinking: true,
      },
    },
    // Every RPC request reads the session; a signed cookie spares the database most of them.
    // A revoked session can stay usable until the cookie expires.
    session: { cookieCache: { enabled: true, maxAge: 5 * 60 } },
    databaseHooks: {
      user: {
        create: { before: checkName },
        update: { before: checkName },
      },
    },
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    advanced: {
      database: {
        generateId: ({ model }) => {
          const prefix = AUTH_ID_PREFIXES[model];
          if (!prefix) {
            throw new Error(`No ID prefix for Better Auth model "${model}"`);
          }
          return newId(prefix);
        },
      },
      defaultCookieAttributes: {
        // The web app and API are same-site subdomains, so Lax still reaches the API while
        // keeping the cookie off cross-site POSTs.
        sameSite: "lax",
        secure: true,
        httpOnly: true,
      },
    },
    disabledPaths: [...PASSWORD_PATHS, ...UNUSED_CODE_PATHS, UNLINK_PATH],
    hooks: { before: guardEmailCodes },
    plugins: [emailCodes(emails), reportFailedSends],
  });

export type Auth = ReturnType<typeof createAuth>;
export type Session = Auth["$Infer"]["Session"];
