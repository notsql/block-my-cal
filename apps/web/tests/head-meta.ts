interface MetaEntry {
  charSet?: string;
  content?: string;
  name?: string;
  property?: string;
  "script:ld+json"?: object;
  title?: string;
}

const readEntry = (entry: MetaEntry): [key: string, value: unknown] => {
  if (entry.title !== undefined) {
    return ["title", entry.title];
  }

  if (entry.charSet !== undefined) {
    return ["charSet", entry.charSet];
  }

  if (entry.name !== undefined) {
    return [`name=${entry.name}`, entry.content ?? ""];
  }

  if (entry["script:ld+json"] !== undefined) {
    return ["script:ld+json", entry["script:ld+json"]];
  }

  if (entry.property !== undefined) {
    return [`property=${entry.property}`, entry.content ?? ""];
  }

  throw new Error(`Unknown meta entry: ${JSON.stringify(entry)}`);
};

// Keyed like `name=robots`, `property=og:url` or `script:ld+json`, so the order of the tags does not matter.
export const headMeta = (
  meta: readonly unknown[] | undefined
): Record<string, unknown> => {
  const entries = (meta ?? []).map((entry) => readEntry(entry as MetaEntry));
  const found = Object.fromEntries(entries);

  if (Object.keys(found).length !== entries.length) {
    throw new Error("The same meta tag is set twice");
  }

  return found;
};
