"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Section, Points } from "@/components/Layout";
import { Prose } from "./copy";
import { SkipLink, SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";

type ContactState = "idle" | "sending" | "stored" | "error";

/** The contact page: the form is the job, so it sits right under the lede;
    what to write about follows it. */
export function ContactPage({ route, content, config }: NativeRouteProps) {
  const strings = uiStringsFor(config.language === "en" ? "en" : "en");
  const [state, setState] = useState<ContactState>("idle");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setState("sending");
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: String(data.get("name") ?? ""),
          email: String(data.get("email") ?? ""),
          message: String(data.get("message") ?? ""),
        }),
      });
      if (!response.ok) throw new Error(`status ${response.status}`);
      const body = (await response.json()) as { ok?: boolean; stored?: boolean };
      if (body.ok !== true || body.stored !== true) throw new Error("not stored");
      setState("stored");
      form.reset();
    } catch {
      setState("error");
    }
  }

  const statusText =
    state === "sending"
      ? strings.contactSending
      : state === "stored"
        ? strings.contactStored
        : state === "error"
          ? strings.contactError
          : "";

  return (
    <>
      <SkipLink href="#main" />
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main" className="ss-doc ss-contact">
        <article>
        <header className="ss-doc-head">
          <h1>{content.h1}</h1>
          <Prose text={content.heroText} className="ss-lede" />
        </header>

        <Section id="write" title={strings.contactFormTitle}>
          <form data-shipsite-contact className="ss-contact-form" onSubmit={onSubmit}>
            <div className="ss-field">
              <label htmlFor="contact-name">Name (optional)</label>
              <input id="contact-name" name="name" autoComplete="name" maxLength={200} />
            </div>
            <div className="ss-field">
              <label htmlFor="contact-email">{strings.contactEmailLabel}</label>
              <input
                id="contact-email"
                name="email"
                type="email"
                maxLength={320}
                required
                autoComplete="email"
                placeholder="you@example.com"
              />
            </div>
            <div className="ss-field">
              <label htmlFor="contact-message">{strings.contactMessageLabel}</label>
              <textarea
                id="contact-message"
                name="message"
                required
                maxLength={5000}
                rows={7}
                placeholder={strings.contactMessagePlaceholder}
              />
            </div>
            <div className="ss-contact-actions">
              <button
                type="submit"
                className="ss-primary"
                disabled={state === "sending"}
                aria-busy={state === "sending"}
              >
                {state === "sending" ? strings.contactSendingButton : strings.contactSendButton}
              </button>
              <p data-shipsite-status role="status" aria-live="polite" className="ss-status">
                {statusText}
              </p>
            </div>
          </form>
        </Section>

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
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default ContactPage;
