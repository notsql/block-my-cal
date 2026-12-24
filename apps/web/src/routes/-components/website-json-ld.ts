import type { ComponentProps } from "react";

import { ENV } from "@/env";

// The router renders this key as a JSON-LD script, but its meta type leaves the key out.
type JsonLdMeta = ComponentProps<"meta"> & { "script:ld+json": object };

export const WEBSITE_JSON_LD: JsonLdMeta = {
  "script:ld+json": {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "notcal",
    url: new URL("/", ENV.VITE_WEB_URL).href,
  },
};
