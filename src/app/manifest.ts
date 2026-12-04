import type { MetadataRoute } from "next";

/**
 * Web App Manifest for installing Our Movie Diary as a standalone PWA.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Our Movie Diary",
    short_name: "Movie Diary",
    description: "A private diary for the films we watch together.",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF7F2",
    theme_color: "#A84B2F",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
