// Browsers and systems borrow each other's names, so the first match wins: Edge also says
// Chrome, Chrome also says Safari, an iPhone also says Mac OS X and Android also says Linux.
const BROWSERS = [
  { name: "Edge", pattern: /\bEdg(?:A|iOS)?\//u },
  { name: "Firefox", pattern: /\b(?:Firefox|FxiOS)\//u },
  { name: "Chrome", pattern: /\b(?:Chrome|CriOS)\//u },
  { name: "Safari", pattern: /\bSafari\//u },
];

const SYSTEMS = [
  { name: "iOS", pattern: /\b(?:iPhone|iPad|iPod)\b/u },
  { name: "Android", pattern: /\bAndroid\b/u },
  { name: "Windows", pattern: /\bWindows\b/u },
  { name: "macOS", pattern: /\bMac OS X\b/u },
  { name: "Linux", pattern: /\bLinux\b/u },
];

// "Chrome on macOS", or the half that is recognised.
export const deviceName = (userAgent: string | null | undefined): string => {
  const names = [BROWSERS, SYSTEMS]
    .map((known) => known.find(({ pattern }) => pattern.test(userAgent ?? "")))
    .filter((found) => found !== undefined)
    .map(({ name }) => name);

  return names.length === 0 ? "Unknown device" : names.join(" on ");
};
