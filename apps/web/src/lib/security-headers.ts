// No script-src yet: the SSR hydration scripts are inline, so locking scripts down needs nonces.
const CONTENT_SECURITY_POLICY = [
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
  // Microsoft's file picker is opened by posting a form to it.
  "form-action 'self' https://onedrive.live.com https://*.sharepoint.com",
].join("; ");

const SECURITY_HEADERS: Record<string, string> = {
  "Content-Security-Policy": CONTENT_SECURITY_POLICY,
  // For browsers that predate frame-ancestors.
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  // Guest and invite links carry their token in the path, so other sites get the origin
  // only. Google needs that origin to accept the Picker's API key.
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

export const setSecurityHeaders = (headers: Headers): void => {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(name, value);
  }
};
