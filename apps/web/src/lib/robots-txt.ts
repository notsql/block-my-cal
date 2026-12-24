// Allows all crawling: a crawler must open a private page to read its noindex.
export const robotsTxt = (webUrl: string): string => `User-agent: *
Disallow:

Sitemap: ${new URL("/sitemap.xml", webUrl).href}
`;
