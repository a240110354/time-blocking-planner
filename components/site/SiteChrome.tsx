import type { ReactNode } from "react";
import { Brand, Header, Footer } from "@/components/Layout";
import { resolveHref } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";

/** The contact link the comp draws in the header row; the page is in the footer too. */
const CONTACT_LINK = { label: "Contact", href: "/contact/" } as const;

/** Invisible until focused; the first Tab on any page offers it. */
export function SkipLink({ href = "#main" }: { href?: string }): ReactNode {
  return (
    <a className="ss-skip" href={href}>
      Skip to content
    </a>
  );
}

export function SiteHeader({ config, current }: { config: SiteConfig; current?: string }): ReactNode {
  const links = [...config.nav, CONTACT_LINK];
  return (
    <Header
      brand={<Brand name={config.brandName} logo={config.brandLogo} href="/" />}
      links={links.map((link) => {
        const href = resolveHref(link.href, config.routes);
        const isCurrent = current !== undefined && (href === current || (current === "/" && href === "/"));
        return (
          <a key={link.href} href={href} aria-current={isCurrent ? "page" : undefined}>
            {link.label}
          </a>
        );
      })}
      actions={
        <a className="ss-primary ss-header-cta" href="/#tool">
          Use the planner
        </a>
      }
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
