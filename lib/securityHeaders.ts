/**
 * Content-Security-Policy, in report-only mode: browsers block nothing yet, but send every breach to
 * /api/csp-report, which writes it to the server log. Once the log is quiet for a while, the same policy can be
 * sent as "Content-Security-Policy" to block those loads for real (a safety net if a script is ever injected).
 * The same text is in public/.htaccess for the files Hostinger serves itself (a test keeps them equal).
 * Scripts: this site, inline (the Next pages and the static apps rely on it), Razorpay checkout and the Meta pixel.
 */
export const CSP_REPORT_ONLY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://checkout.razorpay.com https://connect.facebook.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob: https:",
  "connect-src 'self' https: wss:",
  "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com https://www.youtube.com https://www.youtube-nocookie.com https://iframe.mediadelivery.net https://www.google.com https://calendar.google.com https://docs.google.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https:",
  "frame-ancestors 'self'",
  "report-uri /api/csp-report",
  "report-to csp",
].join("; ");

/** Microphone (voice notes in the planner and workout) and camera only for this site, never for embedded pages. */
export const PERMISSIONS_POLICY = "camera=(self), microphone=(self), geolocation=(), usb=(), serial=(), hid=(), bluetooth=(), browsing-topics=()";
