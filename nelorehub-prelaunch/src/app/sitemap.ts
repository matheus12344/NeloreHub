import type { MetadataRoute } from "next";
import { launch } from "@/lib/content";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    {
      url: launch.site,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
      images: [
        `${launch.site}/opengraph-image`,
        `${launch.site}/images/nelore.webp`,
        `${launch.site}/brand/logo-principal.png`,
      ],
    },
    {
      url: `${launch.site}#plataforma`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${launch.site}#fundadores`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${launch.site}#duvidas`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.7,
    },
  ];
}
