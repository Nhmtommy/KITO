import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Kito — Proforma workspace",
    short_name: "Kito",
    description: "Prepare and share professional proformas for your business.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#f97316",
    icons: [
      { src: "/icons/kito-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/kito-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/kito-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/kito-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
