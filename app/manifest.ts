import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "សៀវភៅចំណូលហាងម៉ូតូ",
    short_name: "សៀវភៅចំណូល",
    description: "កត់ត្រាចំណូលប្រចាំថ្ងៃ សម្រាប់ហាងជួសជុលម៉ូតូ",
    lang: "km",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#c4161c",
    theme_color: "#c4161c",
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
