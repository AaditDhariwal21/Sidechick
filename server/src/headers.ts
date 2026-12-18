// Basic security headers for every page the server answers.

import type { RequestHandler } from "express";

/** A host name, with an optional port. Anything else is not put in a header. */
const HOST = /^[a-z0-9.-]+(:\d+)?$/i;

export const securityHeaders: RequestHandler = (req, res, next) => {
  // The game connects back to where it came from, over a WebSocket. Older
  // Safari does not count ws: or wss: as 'self', so the host is named too.
  const host = req.headers.host ?? "";
  const sockets = HOST.test(host) ? ` wss://${host} ws://${host}` : "";
  res.setHeader(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self'",
      // React and the animations set style attributes.
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      `connect-src 'self'${sockets}`,
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join("; "),
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  // Only over HTTPS: req.secure reads the proxy's X-Forwarded-Proto.
  if (req.secure) res.setHeader("Strict-Transport-Security", "max-age=15552000");
  next();
};
