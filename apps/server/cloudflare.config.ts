import { bindings, defineConfig, triggers } from "cf/config";

export default defineConfig({
  worker: {
    name: "bmc-server-prd",
    compatibilityDate: "2026-11-30",
    compatibilityFlags: ["nodejs_compat", "temporal"],
    entrypoint: "./src/index.ts",
    observability: {
      enabled: true,
    },
    domains: ["api.cal.notdns.me"],
    // Retries failed jobs and finishes any a request left behind. Running more often would keep
    // the Neon database from sleeping.
    triggers: [
      triggers.scheduled({
        schedule: "*/15 * * * *",
      }),
    ],
    env: {
      // A sender on cal.notdns.me, the domain verified in Resend.
      EMAIL_FROM: bindings.text("notcal <noreply@cal.notdns.me>"),
      // Values come from Infisical: `infisical run` in dev, Infisical secret sync to Cloudflare in production.
      BETTER_AUTH_SECRET: bindings.secret(),
      BETTER_AUTH_URL: bindings.secret(),
      CORS_ORIGIN: bindings.secret(),
      GOOGLE_CLIENT_ID: bindings.secret(),
      GOOGLE_CLIENT_SECRET: bindings.secret(),
      MICROSOFT_CLIENT_ID: bindings.secret(),
      MICROSOFT_CLIENT_SECRET: bindings.secret(),
      RESEND_API_KEY: bindings.secret(),
      // Local dev connects to the database in CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE (Infisical /apps/server).
      HYPERDRIVE: bindings.hyperdrive({
        id: "50264a3589be4f05b2dd7306655be4eb",
      }),
      // Limits on guest.submit, the only unauthenticated write: per caller IP, and per event and email.
      SUBMIT_IP_LIMITER: bindings.rateLimit({
        namespace: "1001",
        simple: {
          limit: 10,
          period: 60,
        },
      }),
      SUBMIT_EMAIL_LIMITER: bindings.rateLimit({
        namespace: "1002",
        simple: {
          limit: 3,
          period: 60,
        },
      }),
      // Limit on guestSlot.listTimes, the most expensive unauthenticated read, per caller IP.
      SLOTS_IP_LIMITER: bindings.rateLimit({
        namespace: "1003",
        simple: {
          limit: 60,
          period: 60,
        },
      }),
      // Limit on the procedures that email an address the caller typed in, per signed-in user.
      INVITE_USER_LIMITER: bindings.rateLimit({
        namespace: "1004",
        simple: {
          limit: 20,
          period: 60,
        },
      }),
      // Limit on signing in and up and on emailed codes, against guessing, per caller IP.
      AUTH_IP_LIMITER: bindings.rateLimit({
        namespace: "1005",
        simple: {
          limit: 10,
          period: 60,
        },
      }),
      // Limit on emailing a sign-in or verification code, per address.
      CODE_EMAIL_LIMITER: bindings.rateLimit({
        namespace: "1006",
        simple: {
          limit: 3,
          period: 60,
        },
      }),
    },
  },
});
