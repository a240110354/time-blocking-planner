import { Section, Points, Faq } from "@/components/Layout";
import { Prose } from "./copy";
import { SkipLink, SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { resolveHref } from "@/lib/content";
import type { NativeRouteProps } from "./registry";

type BodyLike = { title?: string; body?: string; text?: string };

/** A section body may carry several approved paragraphs; each gets its own
    reading measure instead of one long block. */
function Body({ text, className }: { text?: string; className?: string }) {
  if (!text) return null;
  return (
    <>
      {text
        .split(/\n\n+/)
        .map((paragraph, i) => (
          <Prose key={i} text={paragraph} className={className} />
        ))}
    </>
  );
}

/** The how-to guide: the approved copy in the site's document family, its
    steps and pitfalls as points, the questions, and the way to the planner. */
export function GuidePage({ route, content, config }: NativeRouteProps) {
  const primary = content.ctas?.[0];
  const secondary = content.ctas?.[1];
  return (
    <>
      <SkipLink href="#main" />
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main" className="ss-doc">
        <header className="ss-doc-head">
          <h1>{content.h1}</h1>
          <Prose text={content.heroText} className="ss-lede" />
        </header>
        {content.sections.map((section) => {
          const items = (section.items ?? []) as BodyLike[];
          return (
            <Section key={section.id} id={section.id} title={section.title}>
              <Body text={section.body} />
              {items.length > 0 && (
                <Points
                  items={items.map((item) => ({
                    title: item.title,
                    text: item.text ?? item.body ?? "",
                  }))}
                />
              )}
            </Section>
          );
        })}
        {(content.faq ?? []).length > 0 && (
          <Section id="faq" title="Questions" band>
            <Faq items={content.faq ?? []} />
          </Section>
        )}
        <div className="ss-actions closing-ctas">
          {primary && (
            <a className="ss-primary" href={resolveHref(primary.href, config.routes)}>
              {primary.label}
            </a>
          )}
          {secondary && (
            <a className="ss-secondary" href={resolveHref(secondary.href, config.routes)}>
              {secondary.label}
            </a>
          )}
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default GuidePage;
