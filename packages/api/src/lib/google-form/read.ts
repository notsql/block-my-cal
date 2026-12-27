import type { ImportedForm } from "@bmc/models/imported-form";
import { ORPCError } from "@orpc/server";

import { moduleError } from "../errors";
import { fetchPage } from "../form-import/fetch-page";
import { isFormsAddress, isGoogleHost, parseFormLink } from "./link";
import { toImportedForm } from "./map";

const TIMEOUT_MS = 10_000;
const CLOSED_PATH = "/closedform";

// Google escapes every "<" in the data, so the first closing tag is its end.
const DATA_START = "var FB_PUBLIC_LOAD_DATA_ = ";
const DATA_END = ";</script>";

const badLink = () =>
  moduleError(
    "form",
    "BAD_REQUEST",
    "Paste the link people use to fill in the form, from Google Forms or Microsoft Forms."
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
    "This form is closed, so Google won't show its questions. Reopen it, or choose it from Google Drive."
  );

const notPublic = () =>
  moduleError(
    "form",
    "FORBIDDEN",
    "Only some people can open this form. Let anyone with the link respond, or choose it from Google Drive."
  );

const unreadable = () =>
  moduleError(
    "form",
    "BAD_GATEWAY",
    "We couldn't read that form from Google. Try again later, or choose it from Google Drive."
  );

const checkRedirect = (target: URL): void => {
  if (!isGoogleHost(target)) {
    throw notPublic();
  }

  if (!isFormsAddress(target)) {
    throw unreadable();
  }

  if (target.pathname.endsWith(CLOSED_PATH)) {
    throw closed();
  }
};

const dataIn = (page: string): unknown => {
  const start = page.indexOf(DATA_START);
  const end = page.indexOf(DATA_END, start);

  if (start === -1 || end === -1) {
    throw unreadable();
  }

  return JSON.parse(page.slice(start + DATA_START.length, end));
};

// Reads a public form as an anonymous visitor would.
export const readGoogleForm = async (url: string): Promise<ImportedForm> => {
  const link = parseFormLink(url);

  if (link === null) {
    throw badLink();
  }

  try {
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    const response = await fetchPage(link, { checkRedirect, signal });

    if (response.status === 404) {
      throw notFound();
    }

    if (response.status === 401 || response.status === 403) {
      throw notPublic();
    }

    if (!response.ok) {
      throw unreadable();
    }

    return toImportedForm(dataIn(await response.text()));
  } catch (error) {
    // Anything else is the network, the time-out or a page that isn't a form.
    throw error instanceof ORPCError ? error : unreadable();
  }
};
