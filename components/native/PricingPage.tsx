import { Section, Faq } from "@/components/Layout";
import { Prose } from "./copy";
import { SkipLink, SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";

type PlanItem = { title?: string; body?: string };
type TableSpec = {
  caption?: string;
  columns?: string[];
  rows?: { cells?: string[] }[];
  lastCheckedAt?: string;
};

/** Paid cards by their title. The site launches free first: paid plans stay on
    the card as "Coming soon" with nothing to buy today — no checkout, no sign-in. */
function isPaid(title: string): boolean {
  return title.startsWith("Pro") || title.startsWith("Template Pack");
}

export function PricingPage({ route, content, config }: NativeRouteProps) {
  const strings = uiStringsFor(config.language === "en" ? "en" : "en");
  const plansSection = content.sections.find((s) => s.id === "plans");
  const plans: PlanItem[] = (plansSection?.items ?? []) as PlanItem[];

  return (
    <>
      <SkipLink href="#main" />
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main" className="ss-doc ss-pricing">
        <header className="ss-doc-head">
          <h1>{content.h1}</h1>
          <Prose text={content.heroText} className="ss-lede" />
        </header>

        <Section id="plans" title={plansSection?.title ?? "The plans"}>
          {plansSection?.body && <Prose text={plansSection.body} />}
          <div className="ss-plans">
            {plans.map((plan) => {
              const title = plan.title ?? "";
              const paid = isPaid(title);
              return (
                <article key={title} className={paid ? "ss-plan" : "ss-plan ss-plan-featured"}>
                  <h2>{title}</h2>
                  <Prose text={plan.body ?? ""} />
                  {paid ? (
                    <p className="ss-plan-cta ss-plan-soon" aria-disabled="true">
                      {strings.pricingComingSoon}
                    </p>
                  ) : (
                    <a className="ss-secondary ss-plan-cta" href="/#tool">
                      {strings.pricingCtaFree}
                    </a>
                  )}
                </article>
              );
            })}
          </div>
        </Section>

        {content.sections
          .filter((s) => s.id !== "plans")
          .map((section) => {
            const table = (section as { table?: TableSpec }).table;
            if (table) {
              const columns = table.columns ?? [];
              const rows = table.rows ?? [];
              // Two table shapes: a comparison table's first column is the row
              // label itself (its header stays visually hidden), while a table
              // whose rows carry one cell per column labels that first column
              // in thead like any other.
              const labelledFirstColumn =
                rows.length > 0 &&
                rows.every((row) => (row.cells?.length ?? 0) === columns.length);
              const dataCellCount = labelledFirstColumn
                ? columns.length - 1
                : columns.length;
              return (
                <Section key={section.id} id={section.id} title={section.title}>
                  {section.body?.split(/\s+(?=Open the free planner|Once your own plans)/).map((paragraph, index) => (
                    <Prose key={index} text={paragraph} />
                  ))}
                  {section.id === "pro-example" && (
                    <a className="ss-primary" href="/#tool">Open the free planner →</a>
                  )}
                  <div className="ss-scroll">
                    <table className="ss-table">
                      {table.caption && <caption>{table.caption}</caption>}
                      <thead>
                        <tr>
                          {!labelledFirstColumn && (
                            <th scope="col">
                              <span className="ss-visually-hidden">Difference</span>
                            </th>
                          )}
                          {columns.map((col) => (
                            <th scope="col" key={col}>
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row, i) => (
                          <tr key={i}>
                            <th scope="row">{row.cells?.[0] === "Saved plans" ? <span style={{whiteSpace: "nowrap", fontSize: "0.875em"}}>Saved plans</span> : row.cells?.[0]}</th>
                            {Array.from({ length: dataCellCount }, (_, c) => (
                              <td key={c}>{row.cells?.[c + 1] ?? ""}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {table.lastCheckedAt && (
                    <p className="ss-table-note">
                      Checked <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt}</time>
                    </p>
                  )}
                </Section>
              );
            }
            return (
              <Section key={section.id} id={section.id} title={section.title}>
                <Prose text={section.body} />
              </Section>
            );
          })}

        {(content.faq ?? []).length > 0 && (
          <Section id="answers" title="Plan questions" band>
            <Faq items={content.faq ?? []} />
          </Section>
        )}
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default PricingPage;
