import { HeroTool, Section, Points, Faq } from "@/components/Layout";
import { SiteHeader, SiteFooter, SkipLink } from "@/components/site/SiteChrome";
import PlannerTool from "./PlannerTool";
import { Prose } from "./copy";
import { resolveHref } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";

type StepLike = { title?: string; body?: string; text?: string };

const UPDATED_FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

function formatUpdated(iso: string): string {
  const date = new Date(`${iso}T00:00:00`);
  return Number.isNaN(date.getTime()) ? iso : UPDATED_FORMAT.format(date);
}

/** The home page: the planner itself first, then how it works, what is free,
    the questions, and the way back to the tool. */
export function HomePage({ route, content, config }: NativeRouteProps) {
  const strings = uiStringsFor(config.language === "en" ? "en" : "en");
  const primary = content.ctas?.[0];
  const secondary = content.ctas?.[1];

  return (
    <>
      <SkipLink href="#main" />
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <HeroTool id="tool" title={content.h1} intro={content.heroText}>
          <PlannerTool strings={strings} />
        </HeroTool>

        {content.sections.map((section) => {
          if (section.id === "how-it-works") {
            return (
              <Section key={section.id} id={section.id} title={section.title}>
                <Prose text={section.body} />
                <img
                  src="/images/week-blocks.png"
                  alt="Coloured rounded blocks arranged along faint grid lines"
                  width={800}
                  height={450}
                  className="section-media"
                  loading="lazy"
                />
                <Points
                  ordered
                  items={(section.steps ?? []).map((st) => {
                    const s = st as StepLike;
                    return { title: s.title, text: s.text ?? s.body ?? "" };
                  })}
                />
              </Section>
            );
          }
          if (section.id === "faq") {
            return (
              <Section key={section.id} id={section.id} title={section.title} band>
                <Prose text={section.body} />
                <Faq items={content.faq ?? []} />
              </Section>
            );
          }
          if (section.id === "start") {
            return (
              <Section key={section.id} id={section.id} title={section.title} band>
                <Prose text={section.body} />
                <div className="ss-actions closing-ctas">
                  {primary && (
                    <a className="ss-primary" href="#tool">
                      {primary.label}
                    </a>
                  )}
                  {secondary && (
                    <a className="ss-secondary" href={resolveHref(secondary.href, config.routes)}>
                      {secondary.label}
                    </a>
                  )}
                </div>
              </Section>
            );
          }
          return (
            <Section key={section.id} id={section.id} title={section.title}>
              <Prose text={section.body} />
            </Section>
          );
        })}
        {content.lastUpdated ? (
          <p className="last-updated">
            Last updated <time dateTime={content.lastUpdated}>{formatUpdated(content.lastUpdated)}</time>
          </p>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default HomePage;
