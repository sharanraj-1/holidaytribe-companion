import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Holiday Tribe Companion",
    short_name: "HT Companion",
    description:
      "Your post-payment travel companion: itinerary, vouchers, SOS support and your Trip Captain, even offline.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0A0A0A",
    theme_color: "#0F0F0F",
    categories: ["travel", "lifestyle"],
    icons: [
      // The official Holiday Tribe icon (75x75 source file)
      { src: "/brand/icon.png", sizes: "75x75", type: "image/png", purpose: "any" },
      // Installable-size renditions of the same icon (npm run icons). Chrome needs 192 and 512.
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
