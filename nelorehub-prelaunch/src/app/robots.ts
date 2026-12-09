import type { MetadataRoute } from "next";
import { launch } from "@/lib/content";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
      },
      {
        userAgent: "Googlebot",
        allow: "/",
      },
      {
        userAgent: "Bingbot",
        allow: "/",
      },
      {
        userAgent: ["Twitterbot", "facebookexternalhit", "WhatsApp"],
        allow: "/",
      },
    ],
    sitemap: `${launch.site}/sitemap.xml`,
    host: launch.site,
  };
}
