import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "مائدة", short_name: "مائدة", lang: "ar", dir: "rtl", start_url: "/dashboard", scope: "/", display: "standalone", background_color: "#292524", theme_color: "#292524", icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }] };
}
