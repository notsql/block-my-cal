// API errors read "[team] This event already has…"; the tag is for logs, not people.
const MODULE_TAG = /^\[[a-z-]+\]\s*/u;

export const errorMessage = (error: unknown, fallback: string): string => {
  if (!(error instanceof Error)) {
    return fallback;
  }

  const message = error.message.replace(MODULE_TAG, "");

  return message === "" ? fallback : message;
};
