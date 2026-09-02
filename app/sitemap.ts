import { MetadataRoute } from "next";
import { LOCALE } from "@/lib/constants/enum";
import { DOCS_REGISTRY } from "@/app/[locale]/(pages)/docs/underverse/_data/docs-registry";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://underverse-ui.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const locales = [LOCALE.VI, LOCALE.EN, LOCALE.KO, LOCALE.JA];
  const now = new Date();

  const routes: MetadataRoute.Sitemap = [];

  // Add root pages for each locale
  locales.forEach((locale) => {
    routes.push({
      url: `${SITE_URL}/${locale}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1.0,
    });
  });

  // Add documentation overview pages for each locale
  locales.forEach((locale) => {
    routes.push({
      url: `${SITE_URL}/${locale}/docs/underverse`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    });
  });

  // Add each component's real detail page (/docs/underverse/[slug]),
  // sourced from the same registry that drives the actual routes so
  // the sitemap can never drift out of sync with what is published.
  locales.forEach((locale) => {
    DOCS_REGISTRY.forEach((item) => {
      routes.push({
        url: `${SITE_URL}/${locale}/docs/underverse/${item.slug}`,
        lastModified: now,
        changeFrequency: "monthly",
        priority: 0.7,
      });
    });
  });

  return routes;
}
