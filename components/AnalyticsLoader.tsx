"use client";

import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

/**
 * The owner's measurement tags (lib/site-config.json, key `analyticsTags`,
 * kept current by Shipsite). Renders nothing: on a production build only it
 * appends each configured tag's script to <head>, with the vendor's
 * bootstrap written as ordinary code. Preview builds never load them.
 */
export default function AnalyticsLoader() {
  useEffect(() => {
    // Inlined at build time: only the explicit production compile measures.
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags = siteConfig.analyticsTags;
    if (!tags) return;

    const head = document.head;
    // Scripts and their bootstraps live for the document, across route changes.
    const addScript = (src: string, bootstrap?: () => void, attrs?: Record<string, string>) => {
      if (Array.from(document.scripts).some(script => script.src === src)) return;
      bootstrap?.();
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      for (const [name, value] of Object.entries(attrs ?? {})) {
        script.setAttribute(name, value);
      }
      head.appendChild(script);
    };

    if (tags.ga4) {
      addScript(`https://www.googletagmanager.com/gtag/js?id=${tags.ga4}`, () => {
        // GA4: dataLayer + gtag bootstrap, then the gtag.js loader.
        const w = window as unknown as {
          dataLayer?: unknown[];
          gtag?: (...args: unknown[]) => void;
        };
        w.dataLayer = w.dataLayer || [];
        w.gtag = function gtag(this: unknown) {
          w.dataLayer!.push(arguments);
        };
        w.gtag("js", new Date());
        w.gtag("config", tags.ga4);
      });
    }

    if (tags.gtm) {
      addScript(`https://www.googletagmanager.com/gtm.js?id=${tags.gtm}`, () => {
        const w = window as unknown as { dataLayer?: unknown[] };
        w.dataLayer = w.dataLayer || [];
        w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      });
    }

    if (tags.clarity) {
      addScript(`https://www.clarity.ms/tag/${tags.clarity}`, () => {
        const w = window as unknown as {
          clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
        };
        w.clarity =
          w.clarity ||
          function () {
            (w.clarity!.q = w.clarity!.q || []).push(arguments);
          };
      });
    }

    if (tags.cloudflare) {
      addScript("https://static.cloudflareinsights.com/beacon.min.js", undefined, {
        "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
      });
    }

    if (tags.plausible?.src) {
      let plausibleOk = false;
      try {
        plausibleOk = new URL(tags.plausible.src).protocol === "https:";
      } catch {
        plausibleOk = false; // invalid URL: skip, never guess an address
      }
      if (plausibleOk) {
        addScript(tags.plausible.src, undefined, {
          "data-domain": tags.plausible.domain ?? "",
        });
      }
    }
  }, []);

  return null;
}
