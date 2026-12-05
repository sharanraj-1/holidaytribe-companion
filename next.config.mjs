import withPWAInit from "@ducanh2912/next-pwa";

/**
 * PWA / service worker (Workbox via @ducanh2912/next-pwa).
 * The service worker is disabled in `next dev` (HMR and SW caching fight each other).
 * To test real offline caching run: npm run build && npm start
 */
const withPWA = withPWAInit({
  dest: "public",
  register: true,
  disable: process.env.NODE_ENV === "development",
  cacheOnFrontEndNav: true,
  aggressiveFrontEndNavCaching: true,
  reloadOnOnline: false,
  fallbacks: { document: "/offline" },
  workboxOptions: {
    disableDevLogs: true,
    skipWaiting: true,
    clientsClaim: true,
    // The default "pages" cache keeps only 32 entries, but the offline trip pack saves every
    // screen, day card and voucher page (36+). This rule is matched first and has room for all of
    // them. NetworkFirst with a short timeout means a dead connection ("wifi but no data")
    // falls back to the saved copy after 3 seconds instead of hanging.
    runtimeCaching: [
      {
        urlPattern: ({ request, url: { pathname }, sameOrigin }) =>
          sameOrigin &&
          !pathname.startsWith("/api/") &&
          !pathname.startsWith("/_next/") &&
          request.headers.get("RSC") !== "1" &&
          request.headers.get("Next-Router-Prefetch") !== "1",
        handler: "NetworkFirst",
        options: {
          cacheName: "ht-pages",
          networkTimeoutSeconds: 3,
          expiration: { maxEntries: 150, maxAgeSeconds: 30 * 24 * 60 * 60 },
        },
      },
    ],
  },
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    // Destination photos (Bali backdrops) are served from the free Unsplash CDN
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
};

export default withPWA(nextConfig);
