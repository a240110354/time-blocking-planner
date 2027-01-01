import { Section } from "@/components/Layout";
import { SkipLink, SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { formatClock, DAY_NAMES } from "@/lib/planner";
import type { NativeRouteProps } from "./registry";
import { Inline } from "./copy";
import Capacity from "./Capacity";

const tasks: [string, number, number, number][] = [
  ["Outline report", 0, 540, 90],
  ["Check sources", 1, 600, 120],
  ["Draft findings", 2, 810, 90],
  ["Sort materials", 4, 540, 60],
];

export default function MonthlyPage({route,content,config}: NativeRouteProps) {
  return <>
    <SkipLink href="#main" />
    <SiteHeader config={config} currentPath={route.path} />
    <main id="main" className="ss-doc"><article>
      <header className="ss-doc-head">
        <h1>{content.h1}</h1>
        <p className="ss-lede"><Inline text={content.heroText} /></p>
      </header>
      <Section id="capacity" title="Copy the monthly capacity table">
        <Capacity />
        <p><strong>Open</strong> is time you can protect for the project. <strong>Need</strong> is the work you intend to finish that week. Enter hours as decimals: an hour and a quarter goes in as 1.25, not 1.15. Use zero for a week away. Leaving a field blank means you still have an estimate to make.</p>
        <p>Copy the starting figures into a spreadsheet before trying a change. Paste into the first cell of an empty sheet so each number gets its own column. Give the sheet a short name like “Report before review” and keep the revised version beside it. The copied balances are a snapshot, not spreadsheet formulas. Copy again after edits and before leaving this page.</p>
        <p>Beside each row, write the thing someone else can use at the end of that week. For a report, “source list with gaps marked” tells a colleague what to look for. “Research” leaves them guessing whether to start chasing missing figures or wait for your draft.</p>
      </Section>
      <Section id="deadline" title="Work back from the delivery date">
        <p>Suppose the report must reach a client by noon on Friday the 30th. Ask what counts as delivery. If the client needs an approved file in a shared folder, sending your draft to a manager at noon misses the deadline. Reserve time to upload the file, test access and send the link before you promise a cutoff for edits.</p>
        <div className="ss-scroll"><table>
          <caption>Report handoffs, starting at the deadline</caption>
          <thead><tr><th>Week</th><th>Finish by</th><th>What must be ready</th></tr></thead>
          <tbody>
            <tr><th>4</th><td>Fri 30, noon</td><td>Approved report and working client link</td></tr>
            <tr><th>3</th><td>Fri 23</td><td>Review copy with charts and source notes</td></tr>
            <tr><th>2</th><td>Fri 16</td><td>Full draft with provisional figures marked</td></tr>
            <tr><th>1</th><td>Fri 9</td><td>Outline, checked sources and first findings</td></tr>
          </tbody>
        </table></div>
        <p>Read up from the bottom to test the sequence. Can the writer start on Monday the 12th with what you will have on the 9th? If a missing source could change the argument, give someone the job of confirming it before that first Friday. Put their name and reply date beside the handoff.</p>
        <p>Separate waiting from working. A reviewer who needs two business days may only cost you a short briefing and a later correction pass. Count your briefing and corrections in Need. Keep the intervening days clear of work that depends on the decision. You can still use them for independent tasks.</p>
        <p>For a Wednesday delivery, count only Monday, Tuesday and the usable part of Wednesday in week four. Label the preceding rows with the three previous workweeks, even if one begins in the prior month. Keep any earlier days outside the table until you give them a specific job.</p>
      </Section>
      <Section id="weekly-check" title="Check each week, not just the total">
        <p>The report has 18 hours available for 16 hours of work. A decision based on that two-hour surplus would commit the reviewer to a Friday draft that the project lead cannot yet produce. Subtract Need from Open on each line to see when the spare hours actually arrive.</p>
        <div className="ss-scroll"><table>
          <caption>What the original balances allow</caption>
          <thead><tr><th>Week</th><th>Hours</th><th>Decision</th></tr></thead>
          <tbody>
            <tr><th>1</th><td>6 − 5 = +1</td><td>Look for an hour of independent preparation.</td></tr>
            <tr><th>2</th><td>4 − 4 = 0</td><td>Protect the draft. Nothing else fits.</td></tr>
            <tr><th>3</th><td>3 − 4 = −1</td><td>Remove an hour before promising the review copy.</td></tr>
            <tr><th>4</th><td>5 − 3 = +2</td><td>Keep room for corrections after review.</td></tr>
          </tbody>
        </table></div>
        <p>To check your own Open figure, list free intervals on paper without connecting a work calendar. Cross out lunch, standing commitments, travel and the time you need to switch projects. A two-hour gap with a half-hour call in the middle gives you 90 minutes in total, but it cannot hold an uninterrupted 90-minute writing session.</p>
        <p>Match the longest task to the longest remaining interval first. If you have to split a task, decide what you can put down and pick up again. For example, verify the figures for one chart before lunch and check the next chart later. Include time to reopen the source file and find your place.</p>
        <p>Use one person’s hours on both sides of the calculation. If an analyst supplies the figures, their analysis belongs on their schedule. Your time checking the figures belongs here. Adding the analyst’s free afternoon to your row makes it look as though you can write while you are in a meeting.</p>
      </Section>
      <Section id="preparation" title="Move preparation ahead of a short week">
        <p>Break down the four hours in week three. In this example, sorting the supporting materials takes one hour, updating charts takes two and checking the review copy takes one. The final numbers arrive in week three. Building charts from old numbers would create a second round of work, but the source files are already available.</p>
        <p>Use Friday of week one to sort those files by report section, label the latest version of each and flag missing permissions. Leave a place for the final figures. That gives the person updating charts a usable folder without asking them to trust an early estimate.</p>
        <div className="ss-scroll"><table>
          <caption>After moving the materials, in hours</caption>
          <thead><tr><th>Week</th><th>Open</th><th>Need</th><th>Left</th></tr></thead>
          <tbody>{[[6,6],[4,4],[3,3],[5,3]].map(([a,b],i) => <tr key={i}><th>{i+1}</th><td>{a}</td><td>{b}</td><td>{a-b}</td></tr>)}</tbody>
        </table></div>
        <p>Try the move in the <a href="#capacity">editable table</a>. Check both ends of the transfer: the receiving week must have room and the sending week must lose the same amount. If the project total drops to 15, you deleted an hour instead of rescheduling it. If it rises to 17, you still have the preparation on both lists.</p>
        <p>The first three weeks now have no margin. Before agreeing to the date, ask what could slip. If source access is uncertain, ask for it now. If the files cannot arrive early, undo the move and discuss a smaller review package, a named helper or a later review date with the person waiting for the draft.</p>
      </Section>
      <Section id="first-week" title="Put week one in the planner">
        <p>Keep the revised table open and <a href="/#tool" target="_blank" rel="noopener">open the weekly planner in a new tab</a>. Transfer the tasks manually. If the grid contains work you want to keep, save that plan first. Use <strong>Clear schedule</strong> to remove the practice week before entering the report blocks.</p>
        <div className="ss-scroll"><table>
          <caption>Report example · Week one after the move</caption>
          <thead><tr><th>Task name</th><th>Day</th><th>Minutes</th><th>Start</th><th>End</th></tr></thead>
          <tbody>{tasks.map(([name,day,start,dur]) => <tr key={name}><th>{name}</th><td>{DAY_NAMES[day]}</td><td>{dur}</td><td>{formatClock(start,true)}</td><td>{formatClock(start+dur,true)}</td></tr>)}</tbody>
        </table></div>
        <ol>
          <li>Switch View to <strong>Day</strong> and choose Mon to set the weekday. Switch back to <strong>Week</strong> to see the full grid. Choosing a day matters because the planner starts on your current weekday.</li>
          <li>Type “Outline report” in Task name, enter 90 in Minutes and type 09:00 in Start time. Choose <strong>Add task</strong>. Find the Monday block and check that it ends at 10:30.</li>
          <li>Set the weekday for each remaining row the same way. Enter the start each time. A blank start asks the planner to find a free slot, which may be earlier than the time you reserved.</li>
          <li>Read the Wednesday block carefully. Type 13:30 for half past one in the afternoon. On a 12-hour display the end should read 3:00 pm. Leave Thursday empty if your other commitments already take that day.</li>
        </ol>
        <p>The grid runs from 08:00 to 18:00. Each task needs at least 15 whole minutes and must end within that window. Combine small related checks into a single block and list the individual checks in your project notes. For more ways to place tasks around meetings, see the <a href="/time-blocking-guide/">time blocking guide</a>.</p>
      </Section>
      <Section id="export" title="Check the exported week against the table">
        <p>Look for overlapping blocks in Week view before exporting. Two tasks booked at once can add up to the right number of minutes while leaving you without enough time to do both. Select a misplaced block and tap its intended slot, then check its new end time.</p>
        <p>Choose <strong>Export PDF</strong> and open the downloaded file, or choose <strong>Print</strong> and inspect the preview. Read the time ranges back from the output rather than from the form. Use the weekday headings to catch a correct time entered on the wrong day.</p>
        <div className="ss-scroll"><table>
          <caption>Week one audit · Minutes from start to finish</caption>
          <thead><tr><th>Check</th><th>Expected</th></tr></thead>
          <tbody>
            <tr><th>Original work</th><td>90 + 120 + 90 = 300</td></tr>
            <tr><th>Friday preparation</th><td>60</td></tr>
            <tr><th>Full week</th><td>360 minutes = 6 hours</td></tr>
          </tbody>
        </table></div>
        <p>If you get 330 minutes, compare individual durations before adding another half hour. A Tuesday block ending at 11:30 instead of noon would explain the difference. Correct the block in the planner and export a fresh copy. Include the actual Monday date in the filename so the recipient knows which week the grid represents.</p>
      </Section>
      <Section id="changes" title="What if the project changes after week one?">
        <p>At the Friday handoff, record what someone can actually use. If you sorted only half the materials, mark the missing files and estimate the time still required. Carry that work into the earliest week when the files will be available. Keep completed work in the original record so you can explain the change.</p>
        <p>If the client brings delivery forward, mark the new cutoff first. Remove any hours that now fall after it, then check whether the reviewer can still return comments in time. Give the client a concrete choice if necessary: the summary by Wednesday or the full report on Friday.</p>
        <p>Once the next handoff is agreed, <a href="/#tool">add the next week’s tasks to the planner</a>.</p>
      </Section>
    </article></main>
    <SiteFooter config={config} />
  </>;
}
