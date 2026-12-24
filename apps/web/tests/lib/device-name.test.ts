import { describe, expect, it } from "vitest";

import { deviceName } from "@/lib/device-name";

const WEBKIT = "AppleWebKit/537.36 (KHTML, like Gecko)";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)";
const LINUX = "Mozilla/5.0 (X11; Linux x86_64)";
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K)";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)";
const IPAD = "Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X)";
const IOS_WEBKIT = "AppleWebKit/605.1.15 (KHTML, like Gecko)";

describe("deviceName", () => {
  it.each([
    ["Chrome on macOS", `${MAC} ${WEBKIT} Chrome/143.0.0.0 Safari/537.36`],
    [
      "Chrome on Windows",
      `${WINDOWS} ${WEBKIT} Chrome/143.0.0.0 Safari/537.36`,
    ],
    ["Chrome on Linux", `${LINUX} ${WEBKIT} Chrome/143.0.0.0 Safari/537.36`],
    [
      "Chrome on Android",
      `${ANDROID} ${WEBKIT} Chrome/143.0.0.0 Mobile Safari/537.36`,
    ],
    [
      "Chrome on iOS",
      `${IPHONE} ${IOS_WEBKIT} CriOS/143.0.0.0 Mobile/15E148 Safari/604.1`,
    ],
    ["Safari on macOS", `${MAC} ${IOS_WEBKIT} Version/18.1 Safari/605.1.15`],
    [
      "Safari on iOS",
      `${IPHONE} ${IOS_WEBKIT} Version/18.1 Mobile/15E148 Safari/604.1`,
    ],
    [
      "Safari on iOS",
      `${IPAD} ${IOS_WEBKIT} Version/18.1 Mobile/15E148 Safari/604.1`,
    ],
    [
      "Firefox on macOS",
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:145.0) Gecko/20100101 Firefox/145.0",
    ],
    [
      "Firefox on Windows",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:145.0) Gecko/20100101 Firefox/145.0",
    ],
    [
      "Firefox on Linux",
      "Mozilla/5.0 (X11; Linux x86_64; rv:145.0) Gecko/20100101 Firefox/145.0",
    ],
    [
      "Firefox on Android",
      "Mozilla/5.0 (Android 15; Mobile; rv:145.0) Gecko/145.0 Firefox/145.0",
    ],
    [
      "Firefox on iOS",
      `${IPHONE} ${IOS_WEBKIT} FxiOS/145.0 Mobile/15E148 Safari/605.1.15`,
    ],
    [
      "Edge on Windows",
      `${WINDOWS} ${WEBKIT} Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0`,
    ],
    [
      "Edge on macOS",
      `${MAC} ${WEBKIT} Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0`,
    ],
    [
      "Edge on Android",
      `${ANDROID} ${WEBKIT} Chrome/143.0.0.0 Mobile Safari/537.36 EdgA/143.0.0.0`,
    ],
    [
      "Edge on iOS",
      `${IPHONE} ${IOS_WEBKIT} Version/18.0 EdgiOS/143.0.0.0 Mobile/15E148 Safari/604.1`,
    ],
  ])("is %s for %s", (name, userAgent) => {
    expect(deviceName(userAgent)).toBe(name);
  });

  it.each([null, undefined, "", "curl/8.7.1", "node"])(
    "is Unknown device for %s",
    (userAgent) => {
      expect(deviceName(userAgent)).toBe("Unknown device");
    }
  );
});
