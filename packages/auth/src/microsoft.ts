import { refreshAccessToken } from "better-auth/oauth2";

const TOKEN_ENDPOINT =
  "https://login.microsoftonline.com/common/oauth2/v2.0/token";

// Better Auth refreshes with a fixed list of scopes, but a login may have granted the calendar,
// online meetings or both. ".default" asks for whatever this one has.
export const microsoftRefresh =
  (client: { clientId: string; clientSecret: string }) =>
  async (refreshToken: string) =>
    await refreshAccessToken({
      refreshToken,
      options: client,
      tokenEndpoint: TOKEN_ENDPOINT,
      extraParams: {
        scope: "https://graph.microsoft.com/.default offline_access",
      },
    });
