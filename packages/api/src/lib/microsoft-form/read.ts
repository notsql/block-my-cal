import type { ImportedForm } from "@bmc/models/imported-form";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { moduleError } from "../errors";
import {
  isFormsAddress,
  isListedHost,
  parseFormAddress,
  parseFormLink,
} from "./link";
import { toImportedForm } from "./map";

const TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 5;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const NOT_FOUND_PATH = "/pagenotfound.aspx";

const NOT_FOUND_CODE = "1001";
const CLOSED_CODES = new Set(["5000", "5003"]);

// The JSON string in the form's page that says where its questions are.
const FORM_ADDRESS = /"prefetchFormUrl"\s*:\s*(?<literal>"(?:[^"\\]|\\.)*")/u;

const errorSchema = z.object({ error: z.object({ code: z.string() }) });

const badLink = () =>
  moduleError(
    "form",
    "BAD_REQUEST",
    "Paste the link people use to fill in the form, like https://forms.office.com/r/…"
  );

const notFound = () =>
  moduleError(
    "form",
    "NOT_FOUND",
    "We couldn't find that form. Check the link and try again."
  );

const closed = () =>
  moduleError(
    "form",
    "CONFLICT",
    "This form is closed, so Microsoft won't show its questions. Reopen it, then try again."
  );

const notPublic = () =>
  moduleError(
    "form",
    "FORBIDDEN",
    "Only some people can open this form. In Microsoft Forms, let anyone respond, then try again."
  );

const unreadable = () =>
  moduleError(
    "form",
    "BAD_GATEWAY",
    "We couldn't read that form from Microsoft. Try again later."
  );

const redirectTarget = (response: Response, from: URL): URL => {
  const location = response.headers.get("Location");
  const target = location === null ? null : URL.parse(location, from);

  if (target === null) {
    throw unreadable();
  }

  if (!isListedHost(target)) {
    throw notPublic();
  }

  if (!isFormsAddress(target)) {
    throw unreadable();
  }

  if (target.pathname.toLowerCase() === NOT_FOUND_PATH) {
    throw notFound();
  }

  return target;
};

// Redirects are followed by hand, so nothing but Microsoft Forms is ever fetched.
const fetchAnswer = async (
  url: URL,
  signal: AbortSignal,
  redirectsLeft = MAX_REDIRECTS
): Promise<Response> => {
  const response = await fetch(url.href, { redirect: "manual", signal });

  if (!REDIRECT_STATUSES.has(response.status)) {
    return response;
  }

  const target = redirectTarget(response, url);

  if (redirectsLeft === 0) {
    throw unreadable();
  }

  return await fetchAnswer(target, signal, redirectsLeft - 1);
};

const errorCode = (text: string): string | undefined => {
  try {
    return errorSchema.safeParse(JSON.parse(text)).data?.error.code;
  } catch {
    return undefined;
  }
};

const fetchText = async (url: URL, signal: AbortSignal): Promise<string> => {
  const response = await fetchAnswer(url, signal);
  const text = await response.text();
  const code = errorCode(text);

  if (response.status === 404 || code === NOT_FOUND_CODE) {
    throw notFound();
  }

  if (code !== undefined && CLOSED_CODES.has(code)) {
    throw closed();
  }

  if (response.status === 401 || response.status === 403) {
    throw notPublic();
  }

  if (!response.ok) {
    throw unreadable();
  }

  return text;
};

const formAddressIn = (page: string): URL => {
  const literal = FORM_ADDRESS.exec(page)?.groups?.literal;
  const address =
    literal === undefined ? null : parseFormAddress(JSON.parse(literal));

  if (address === null) {
    throw unreadable();
  }

  return address;
};

// Reads a public form as an anonymous visitor would.
export const readMicrosoftForm = async (url: string): Promise<ImportedForm> => {
  const link = parseFormLink(url);

  if (link === null) {
    throw badLink();
  }

  try {
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    const page = await fetchText(link, signal);
    const form = await fetchText(formAddressIn(page), signal);

    return toImportedForm(JSON.parse(form));
  } catch (error) {
    // Anything else is the network, the time-out or an answer that isn't a form.
    throw error instanceof ORPCError ? error : unreadable();
  }
};
