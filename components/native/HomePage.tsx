import { HeroTool, Section, Points, Faq } from "@/components/Layout";
import { SiteHeader, SiteFooter, SkipLink } from "@/components/site/SiteChrome";
import PlannerTool from "./PlannerTool";
import { Prose } from "./copy";
import { resolveHref } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { exampleWeek } from "@/lib/planner";
import type { NativeRouteProps } from "./registry";

type StepLike = { title?: string; body?: string; text?: string };

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

/** 540 → "9:00 am", 1020 → "5:00 pm" — the tool's own clock style. */
function clock(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const mm = minutes % 60;
  const h12 = ((h + 11) % 12) + 1;
  return `${h12}:${String(mm).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

/** 90 → "1.5 h", 45 → "45 min", 120 → "2 h". */
function durLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  if (minutes % 60 === 0) return `${minutes / 60} h`;
  return `${minutes / 60} h`;
}

/** The home page: the planner itself first with one short hint, then the
    example-week template, three steps, print and export, what is free, the
    questions, and the way back to the tool. */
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
          if (section.id === "template-example") {
            const week = [...exampleWeek()].sort(
              (a, b) => a.day - b.day || a.start - b.start,
            );
            return (
              <Section
                key={section.id}
                id={section.id}
                title={section.title}
                aside={
                  <div className="ss-scroll">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th scope="col">Day</th>
                          <th scope="col">Time</th>
                          <th scope="col">Block</th>
                          <th scope="col">Length</th>
                        </tr>
                      </thead>
                      <tbody>
                        {week.map((t) => (
                          <tr key={t.id}>
                            <th scope="row">{DAY_NAMES[t.day]}</th>
                            <td>
                              {clock(t.start)} – {clock(t.start + t.dur)}
                            </td>
                            <td>
                              {t.name}
                              {t.name === "Team sync" && t.day === 2
                                ? " (overlaps on purpose)"
                                : ""}
                            </td>
                            <td>{durLabel(t.dur)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                }
              >
                <Prose text={section.body} />
              </Section>
            );
          }
          if (section.id === "three-steps" || section.id === "print-export") {
            return (
              <Section key={section.id} id={section.id} title={section.title}>
                <Prose text={section.body} />
                <Points
                  ordered={section.id === "three-steps"}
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
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default HomePage;
