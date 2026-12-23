import type { QueryClient } from "@tanstack/react-query";
import { queryOptions, skipToken } from "@tanstack/react-query";
import { z } from "zod";

// Microsoft's file picker takes neither Graph's token nor its consent, so choosing a workbook
// has a sign-in of its own, in the browser. Its token only reads, lasts about an hour and is
// never stored.

const LOGIN_URL = "https://login.microsoftonline.com";
const DRIVE_URL =
  "https://graph.microsoft.com/v1.0/me/drive?$select=driveType,webUrl";
// Registered on the Entra app as a single-page app's return address.
const RETURN_PATH = "/connect/onedrive";
const STORAGE_KEY = "onedrive-sign-in";
const SHAREPOINT_HOST = ".sharepoint.com";

const driveSchema = z.object({ driveType: z.string(), webUrl: z.url() });
const tokenSchema = z.object({ access_token: z.string() });
// What the page needs once Microsoft sends the organiser back to it.
const attemptSchema = z.object({
  clientId: z.string(),
  eventId: z.string(),
  pickerUrl: z.string(),
  state: z.string(),
  tenant: z.string(),
  verifier: z.string(),
});

export type OneDriveSignIn =
  | { eventId: string; pickerUrl: string; token: string }
  | { eventId: string | null; pickerUrl: null; token: null };

interface PickerSession {
  pickerUrl: string;
  token: string;
}

// Holds a finished sign-in in memory between the return page and the event's connectors, where
// the picker is open for as long as this is set.
const pickerKey = (eventId: string): string[] => ["onedrive-picker", eventId];

export const oneDrivePickerQuery = (eventId: string) =>
  queryOptions<PickerSession | null>({
    queryKey: pickerKey(eventId),
    queryFn: skipToken,
  });

// Opens the event's picker, or closes it with null.
export const setOneDrivePicker = (
  queryClient: QueryClient,
  eventId: string,
  session: PickerSession | null
): void => {
  queryClient.setQueryData<PickerSession | null>(pickerKey(eventId), session);
};

const returnUrl = (): string => `${window.location.origin}${RETURN_PATH}`;

const randomText = (): string =>
  crypto.getRandomValues(new Uint8Array(32)).toBase64({
    alphabet: "base64url",
    omitPadding: true,
  });

const challengeFor = async (verifier: string): Promise<string> => {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier)
  );

  return new Uint8Array(hash).toBase64({
    alphabet: "base64url",
    omitPadding: true,
  });
};

// Personal and work accounts have different pickers, each with its own scope.
const findPicker = async (
  graphToken: string
): Promise<{ pickerUrl: string; scope: string; tenant: string }> => {
  const response = await fetch(DRIVE_URL, {
    headers: { Authorization: `Bearer ${graphToken}` },
  });

  if (!response.ok) {
    throw new Error(`OneDrive answered ${response.status}`);
  }

  const { driveType, webUrl } = driveSchema.parse(await response.json());

  if (driveType === "personal") {
    return {
      pickerUrl: "https://onedrive.live.com/picker",
      scope: "OneDrive.ReadOnly",
      tenant: "consumers",
    };
  }

  const { hostname, origin } = new URL(webUrl);

  if (!hostname.endsWith(SHAREPOINT_HOST)) {
    throw new Error("We can't open this account's OneDrive");
  }

  return {
    pickerUrl: `${origin}/_layouts/15/FilePicker.aspx`,
    scope: `${origin}/MyFiles.Read`,
    tenant: "organizations",
  };
};

// Where to send the organiser. Microsoft asks for approval the first time only.
export const oneDriveSignInUrl = async (request: {
  clientId: string;
  eventId: string;
  graphToken: string;
  loginHint: string | null;
}): Promise<string> => {
  const { clientId, eventId, graphToken, loginHint } = request;
  const { pickerUrl, scope, tenant } = await findPicker(graphToken);
  const state = randomText();
  const verifier = randomText();

  const url = new URL(`${LOGIN_URL}/${tenant}/oauth2/v2.0/authorize`);
  url.search = new URLSearchParams({
    client_id: clientId,
    code_challenge: await challengeFor(verifier),
    code_challenge_method: "S256",
    redirect_uri: returnUrl(),
    response_mode: "query",
    response_type: "code",
    scope,
    state,
  }).toString();

  if (loginHint !== null) {
    url.searchParams.set("login_hint", loginHint);
  }

  const attempt: z.infer<typeof attemptSchema> = {
    clientId,
    eventId,
    pickerUrl,
    state,
    tenant,
    verifier,
  };
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(attempt));

  return url.toString();
};

const takeAttempt = (): z.infer<typeof attemptSchema> | null => {
  const stored = window.sessionStorage.getItem(STORAGE_KEY);
  window.sessionStorage.removeItem(STORAGE_KEY);

  return stored === null
    ? null
    : (attemptSchema.safeParse(JSON.parse(stored)).data ?? null);
};

// Swaps the code Microsoft sent back for the picker's token. Each sign-in works once.
export const finishOneDriveSignIn = async (answer: {
  code?: string;
  state?: string;
}): Promise<OneDriveSignIn> => {
  const attempt = takeAttempt();

  if (!attempt) {
    return { eventId: null, pickerUrl: null, token: null };
  }

  const { clientId, eventId, pickerUrl, state, tenant, verifier } = attempt;
  const refused = { eventId, pickerUrl: null, token: null };

  if (!answer.code || answer.state !== state) {
    return refused;
  }

  const response = await fetch(`${LOGIN_URL}/${tenant}/oauth2/v2.0/token`, {
    method: "POST",
    body: new URLSearchParams({
      client_id: clientId,
      code: answer.code,
      code_verifier: verifier,
      grant_type: "authorization_code",
      redirect_uri: returnUrl(),
    }),
  });

  if (!response.ok) {
    return refused;
  }

  const { access_token: token } = tokenSchema.parse(await response.json());

  return { eventId, pickerUrl, token };
};
