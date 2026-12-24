import { ENV } from "@/env";

interface PageSummary {
  description: string;
  title: string;
}

interface PublicPage extends PageSummary {
  path: string;
}

export const pageMeta = ({ title, description }: PageSummary) => [
  { title },
  { name: "description", content: description },
  { property: "og:title", content: title },
  { property: "og:description", content: description },
];

// Only for pages search engines may list; the root route keeps every other page out.
export const publicPageHead = ({ title, description, path }: PublicPage) => {
  const url = new URL(path, ENV.VITE_WEB_URL).href;

  return {
    meta: [
      ...pageMeta({ title, description }),
      { name: "robots", content: "index, follow" },
      { property: "og:url", content: url },
    ],
    links: [{ rel: "canonical", href: url }],
  };
};
