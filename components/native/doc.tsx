import { Section, Points, Faq } from "@/components/Layout";
import { Prose } from "./copy";
import { SkipLink, SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import type { NativeRouteProps } from "./registry";

/** The four policy pages share this document renderer: the policy's own
    heading and short version first, then its sections in approved order. */
export function DocPage({ route, content, config }: NativeRouteProps) {
  const hasFaq = (content.faq ?? []).length > 0;
  return (
    <>
      <SkipLink href="#main" />
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main" className="ss-doc">
        <article>
        <header className="ss-doc-head">
          <h1>{content.h1}</h1>
          <Prose text={content.heroText} className="ss-lede" />
        </header>
        {content.sections.map((section) => (
          <Section key={section.id} id={section.id} title={section.title}>
            <Prose text={section.body} />
            {section.items && section.items.length > 0 && (
              <Points
                items={section.items.map((item) => ({ title: item.title, text: item.body ?? "" }))}
              />
            )}
          </Section>
        ))}
        {hasFaq && (
          <Section id="answers" title="Questions" band>
            <Faq items={content.faq ?? []} />
          </Section>
        )}
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
