"use client";

import { useEffect } from "react";
import type { SiteConfig } from "@/lib/site-config";

type AnalyticsTags = NonNullable<SiteConfig["analyticsTags"]>;

/**
 * The owner's measurement tags (lib/site-config.json, key `analyticsTags`,
 * kept current by Shipsite). Renders nothing: on a production build only it
 * appends each configured tag's script to <head>, with the vendor's
 * bootstrap written as ordinary code. Preview builds never load them.
 */
export default function AnalyticsLoader({ tags }: { tags?: AnalyticsTags }) {
  useEffect(() => {
    // Inlined at build time: only the explicit production compile measures.
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    if (!tags) return;

    const head = document.head;
    const added: HTMLScriptElement[] = [];
    const addScript = (src: string, attrs?: Record<string, string>) => {
      if (head.querySelector(`script[src="${src}"]`)) return; // never duplicate
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      for (const [name, value] of Object.entries(attrs ?? {})) {
        script.setAttribute(name, value);
      }
      head.appendChild(script);
      added.push(script);
    };

    if (tags.ga4) {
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
      addScript(`https://www.googletagmanager.com/gtag/js?id=${tags.ga4}`);
    }

    if (tags.gtm) {
      const w = window as unknown as { dataLayer?: unknown[] };
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      addScript(`https://www.googletagmanager.com/gtm.js?id=${tags.gtm}`);
    }

    if (tags.clarity) {
      const w = window as unknown as {
        clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
      };
      w.clarity =
        w.clarity ||
        function (...args: unknown[]) {
          (w.clarity!.q = w.clarity!.q || []).push(args);
        };
      addScript(`https://www.clarity.ms/tag/${tags.clarity}`);
    }

    if (tags.cloudflare) {
      addScript("https://static.cloudflareinsights.com/beacon.min.js", {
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
        addScript(tags.plausible.src, {
          "data-domain": tags.plausible.domain ?? "",
        });
      }
    }

    return () => {
      for (const script of added) script.remove();
    };
  }, [tags]);

  return null;
}
