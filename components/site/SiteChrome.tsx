"use client";

import type { ReactNode } from "react";
import { AccountArea } from "@/components/AccountArea";
import { usePathname } from "next/navigation";
import { Brand, Header, Footer } from "@/components/Layout";
import { resolveHref } from "@/lib/content";
import { primary as strings } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";

/** The contact link the comp draws in the header row; the page is in the footer too. */
const CONTACT_LINK = { label: "Contact", href: "/contact/" } as const;

/** "/pricing/" and "/pricing" are the same page. */
function normalise(path: string): string {
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}

/** Invisible until focused; the first Tab on any page offers it. */
export function SkipLink({ href = "#main" }: { href?: string }): ReactNode {
  return (
    <a className="ss-skip" href={href}>
      {strings.skip}
    </a>
  );
}

export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }): ReactNode {
  const pathname = usePathname();
  const current = normalise(currentPath ?? pathname ?? "/");
  const links = [...config.nav, CONTACT_LINK];
  return (
    <Header
      brand={<Brand name={config.brandName} logo={config.brandLogo} href="/" />}
      links={links.map((link) => {
        const href = resolveHref(link.href, config.routes);
        const isCurrent = normalise(href) === current;
        return (
          <a key={link.href} href={href} aria-current={isCurrent ? "page" : undefined}>
            {link.label}
          </a>
        );
      })}
      actions={config.runtimeRequirements?.requiresAuth && !("freeFirstLaunch" in config && config.freeFirstLaunch) ? (
        <AccountArea pricingHref={config.publicSalesAllowed ? "/pricing/" : ""} />
      ) : current === "/" ? null : (
        <a className="ss-primary ss-header-cta" href="/#tool">
          {strings.usePlanner}
        </a>
      )}
    />
  );
}

export function SiteFooter({ config }: { config: SiteConfig }): ReactNode {
  return (
    <Footer smallprint={<span>{config.footerNote}</span>}>
      {(config.footerGroups ?? []).map((group) => (
        <nav key={group.title} aria-label={group.title}>
          <h2>{group.title}</h2>
          <ul>
            {group.links.map((link) => (
              <li key={link.href}>
                <a href={resolveHref(link.href, config.routes)}>{link.label}</a>
              </li>
            ))}
          </ul>
        </nav>
      ))}
    </Footer>
  );
}
