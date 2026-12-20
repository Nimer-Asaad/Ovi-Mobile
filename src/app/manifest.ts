import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ovi Mobile",
    short_name: "Ovi",
    lang: "ar",
    dir: "rtl",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    theme_color: "#081928",
    background_color: "#081928",
    icons: [
      { src: "/ovi-192.png", sizes: "192x192", type: "image/png" },
      { src: "/ovi-512.png", sizes: "512x512", type: "image/png" },
      { src: "/ovi-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
