import { Section, Points, Faq } from "@/components/Layout";
import { Inline } from "./copy";
import { SkipLink, SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { resolveHref } from "@/lib/content";
import type { NativeRouteProps } from "./registry";

type BodyLike = { title?: string; body?: string; text?: string };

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
        <article>
        <header className="ss-doc-head">
          <h1>{content.h1}</h1>
          <p className="ss-lede">To time block, put fixed commitments on your week first, give each priority a start and end time, then leave space between tasks. <a href="/">Open the editable planner</a> to try it without connecting a calendar or signing up.</p>
        </header>
        <Section id="offline-week" title="How to time block without connecting your work calendar">
          <p><Inline text={content.heroText} /></p>
          <p>Here’s how to time block without connecting a calendar: open your work calendar beside the planner and compare them one day at a time. Use the calendar to answer “When have I promised to be somewhere?” and the planner to answer “What will I finish in the time that’s left?” If an invitation changes, update the busy time by hand. Moving a block here won’t notify anyone or change an invitation.</p>
          <p>Start with one outcome you can recognize at the end of the day. Instead of “report,” try “draft the three findings for Friday’s report.” Estimate how long the draft takes, including the few minutes you’ll need to find your notes. If it needs an uninterrupted hour, two half-hour openings won’t do the same job.</p>
          <p><a href="/new-page/">Check four weeks of capacity with the monthly time blocking template</a></p>
        </Section>
        <Section id="busy-times" title="Copy only busy times and mark what cannot move">
          <p>Check that you’re looking at the same week in both places. Copy the day, start time and duration of each commitment. Leave out guest names, meeting links and confidential titles. For an appointment across town, count the journey there and back as busy time too.</p>
          <p>For a manual plan, start with an empty week. If the sample is showing, use <strong>Clear schedule</strong> only if you don’t need those blocks. In <strong>Week</strong> view, enter <strong>Busy – fixed</strong> as the task name, choose <strong>1.5 h</strong> (90 minutes) for Duration and <strong>Ochre</strong> for Colour, then select <strong>Add task</strong>. The planner finds a free slot. Focus the new block. Use the left or right arrow to reach Wednesday and the up or down arrow to set 9:30 am. Check that it ends at 11:00 am. “Fixed” is a reminder in the name, not a lock.</p>
          <p>Before you mark a second meeting fixed, ask who has to agree to a change. A client appointment might depend on a room booking, while your own team might be happy to meet later. If both times are firm, settle the conflict with the people involved before you plan work around it.</p>
        </Section>
        <Section id="wednesday" title="Wednesday: move the flexible meeting and leave a 15-minute gap">
          <p>In the example week, the fixed appointment is called <strong>1:1 design review</strong>. Assume the team can move its sync. At 10:00 am the review still has an hour to go, so you’d miss the entire sync. Keep the review in place and move the whole Team sync block, preserving its length.</p>
          <div className="ss-scroll">
            <table>
              <caption>Wednesday morning · all times am</caption>
              <thead><tr><th scope="col">Block</th><th scope="col">Before</th><th scope="col">After</th></tr></thead>
              <tbody>
                <tr><th scope="row">1:1 design review</th><td>9:30–11:00</td><td>9:30–11:00</td></tr>
                <tr><th scope="row">Team sync</th><td>10:00–10:30</td><td><strong>11:15–11:45</strong></td></tr>
                <tr><th scope="row">Between meetings</th><td>30 min overlap</td><td>15 min free</td></tr>
              </tbody>
            </table>
          </div>
          <p><a href="/">Try the Wednesday move in the planner</a>. Check both sides of the new slot. The review ends at 11:00, leaving a quarter hour to send decisions and open the team agenda. The sync ends at 11:45. There’s no later Wednesday block in the sample, so nothing else needs to move.</p>
          <p>What if you have a call at noon? You still have fifteen minutes after the sync. If you need to leave for that call at 11:30, the proposed slot fails. Mark the travel time first and look for a later opening rather than trimming the meeting to make the grid look clear.</p>
        </Section>
        <Section id="try-week" title="Try the example week in the planner">
          <p>Loading the example replaces the week on screen. If you want to keep your work, use <strong>Save this plan</strong> under <strong>More options</strong> first. Check that the plan was saved, then choose <strong>Load an example week</strong> in the same menu. You don’t need to add the busy block again.</p>
          <p>In Week view, tab to Wednesday’s Team sync at 10:00 am. Press the down arrow five times to reach 11:15 am. Each step moves the meeting fifteen minutes.</p>
          <p>Prefer a mouse? Try dragging the middle of Team sync to 11:15 am in the same column. If it stays at 10:00, use the keyboard steps above. Check the day and times against the table before printing. If the sync now starts at 11:00, move it down one more step. The meetings no longer overlap at 11:00, but you’d have no time to write up the review.</p>
          <p>Choose <strong>Print</strong> to check the week in print preview. On paper, jot the actual finish time beside each meeting. If the review runs late every Wednesday, use those notes to decide whether to book a longer review or move the next sync further out.</p>
        </Section>
        {content.sections.map((section) => {
          const items = (section.items ?? []) as BodyLike[];
          return (
            <Section key={section.id} id={section.id} title={section.title}>
              {section.body?.split(/\n\n+|\s+(?=Newport['’]s other contribution|Say your week holds|Now check it behaves|When the week looks right)/).map((paragraph, i) => (
                <p key={i}><Inline text={paragraph} /></p>
              ))}
              {section.id === "weekly-review" && (
                <div className="ss-scroll">
                  <table>
                    <caption>Friday notes for next Wednesday</caption>
                    <thead><tr><th scope="col">What happened</th><th scope="col">What to change</th></tr></thead>
                    <tbody>
                      <tr><td>Review finished at 11:10 am</td><td>Ask for an 11:30 am sync to keep time for notes.</td></tr>
                      <tr><td>Sync finished at noon</td><td>Keep lunch free. Put follow-up calls after lunch.</td></tr>
                    </tbody>
                  </table>
                </div>
              )}
              {section.id === "cal-newport" && (
                <p>For a paper version, see Newport’s <a href="https://calnewport.com/deep-habits-the-importance-of-planning-every-minute-of-your-work-day/">daily planning example</a>. If you’re deciding how to time block a project across several days, compare it with his <a href="https://calnewport.com/deep-habits-plan-your-week-in-advance/">weekly planning routine</a>.</p>
              )}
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
          <Section id="answers" title="Questions" band>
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
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default GuidePage;
