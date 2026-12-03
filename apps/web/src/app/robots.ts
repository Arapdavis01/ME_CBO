// apps/web/src/app/robots.ts
import type { MetadataRoute } from "next";
import { siteUrl } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Members-only and technical areas should never appear in search results.
        disallow: [
          "/api/",
          "/admin",
          "/dashboard",
          "/members",
          "/impact",
          "/inventory",
          "/incidents",
          "/swap-shop",
          "/learning",
          "/finance",
          "/profile",
          "/events/",
          "/check-in",
          "/login",
          "/mfa",
          "/forgot-password",
          "/reset-password",
          "/verify-email",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
