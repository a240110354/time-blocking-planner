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

/** The checkout call to action per plan card, keyed by the card's title. */
function planAction(
  title: string,
  strings: ReturnType<typeof uiStringsFor>,
): { href: string; label: string; product?: string; primary?: boolean } {
  if (title.startsWith("Pro, billed yearly")) {
    return {
      href: "/api/pay/checkout?plan=pro_annual",
      label: strings.pricingCtaYearly,
      product: "pro_annual",
    };
  }
  if (title.startsWith("Template Pack")) {
    return {
      href: "/api/pay/checkout?plan=template_pack",
      label: strings.pricingCtaPack,
      product: "template_pack",
    };
  }
  if (title.startsWith("Pro")) {
    return {
      href: "/api/pay/checkout?plan=pro_monthly",
      label: strings.pricingCtaMonthly,
      product: "pro_monthly",
      primary: true,
    };
  }
  return { href: "/#tool", label: strings.pricingCtaFree };
}

export function PricingPage({ route, content, config }: NativeRouteProps) {
  const strings = uiStringsFor(config.language === "en" ? "en" : "en");
  const plansSection = content.sections.find((s) => s.id === "plans");
  const plans: PlanItem[] = (plansSection?.items ?? []) as PlanItem[];

  return (
    <>
      <SkipLink href="#main" />
      <SiteHeader config={config} current={route.path} />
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
              const action = planAction(title, strings);
              return (
                <article
                  key={title}
                  className={action.primary ? "ss-plan ss-plan-featured" : "ss-plan"}
                >
                  <h2>{title}</h2>
                  <Prose text={plan.body ?? ""} />
                  {action.product ? (
                    <a
                      className="ss-primary ss-plan-cta"
                      href={action.href}
                      data-shipsite-checkout=""
                      data-product={action.product}
                      data-shipsite-cta=""
                      data-shipsite-moment="page"
                      data-shipsite-offer={action.product}
                    >
                      {action.label}
                    </a>
                  ) : (
                    <a className="ss-secondary ss-plan-cta" href={action.href}>
                      {action.label}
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
              return (
                <Section key={section.id} id={section.id} title={section.title}>
                  {section.body && <Prose text={section.body} />}
                  <div className="ss-scroll">
                    <table className="ss-table">
                      {table.caption && <caption>{table.caption}</caption>}
                      <thead>
                        <tr>
                          <th scope="col">
                            <span className="ss-visually-hidden">Difference</span>
                          </th>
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
                            <th scope="row">{row.cells?.[0]}</th>
                            {columns.map((_, c) => (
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
          <Section id="faq" title="Plan questions" band>
            <Faq items={content.faq ?? []} />
          </Section>
        )}
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default PricingPage;
