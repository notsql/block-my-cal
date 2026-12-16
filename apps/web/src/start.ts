import { createMiddleware, createStart } from "@tanstack/react-start";

import { setSecurityHeaders } from "@/lib/security-headers";

const securityHeadersMiddleware = createMiddleware().server(
  async ({ next }) => {
    const result = await next();

    setSecurityHeaders(result.response.headers);

    return result;
  }
);

export const startInstance = createStart(() => ({
  requestMiddleware: [securityHeadersMiddleware],
}));
