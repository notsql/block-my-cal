import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import * as schema from "@bmc/db/schema/auth";
import { AUTH_ID_PREFIXES, AuthProvider } from "@bmc/models/auth";
import { APIError } from "better-auth/api";
import { betterAuth } from "better-auth/minimal";

import { microsoftRefresh } from "./microsoft";

// Names go into invitation emails, so they cannot carry a long message.
const MAX_NAME_LENGTH = 100;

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

export const createAuth = (env: AuthConfig, database: Database) =>
  betterAuth({
    database: drizzleAdapter(database, {
      provider: "pg",
      schema,
    }),
    trustedOrigins: [env.CORS_ORIGIN],
    emailAndPassword: { enabled: true },
    // Organisers link Google and Microsoft only for their calendars and calls; nobody signs in
    // with either.
    socialProviders: {
      [AuthProvider.Google]: {
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        // Calendar jobs run after the organiser has gone, so they need a refresh token, which
        // Google only returns on a consent screen.
        accessType: "offline",
        prompt: "consent",
        // Linking only: Google never creates a user, and the client cannot sign in with an ID token.
        disableSignUp: true,
        disableIdTokenSignIn: true,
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
        disableSignUp: true,
        disableIdTokenSignIn: true,
        // Microsoft often leaves the email out; the sign-in name is the address.
        mapProfileToUser: (profile) => ({
          email: profile.email ?? profile.preferred_username,
        }),
      },
    },
    account: {
      encryptOAuthTokens: true,
      // The calendar can belong to a different address from the one the organiser signs in with.
      accountLinking: {
        allowDifferentEmails: true,
        // Microsoft does not say whether an address is verified, so linking refuses it otherwise.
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
    plugins: [],
  });

export type Auth = ReturnType<typeof createAuth>;
export type Session = Auth["$Infer"]["Session"];
