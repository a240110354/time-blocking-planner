// Words the site's own code writes for a visitor, by key, in this site's
// language. Pages pass uiStringsFor(language) to client tools as props; a
// client component never imports lib/site-config or content/*.json.

export const primary = {
  // Chrome
  skip: "Skip to content",
  menu: "Menu",
  usePlanner: "Use the planner",
  brandTag: "Free weekly time blocking planner",

  // Planner tool — form
  toolLabel: "Weekly time block planner",
  taskName: "Task name",
  taskNamePlaceholder: "e.g. Deep work on report",
  duration: "Duration",
  colour: "Colour",
  berry: "Berry",
  pine: "Pine",
  slate: "Slate",
  ochre: "Ochre",
  addTask: "Add task",
  addTaskHint: "Free and no sign-up: the plan stays in your browser.",
  nameRequired: "Give the task a name first.",
  noSlotError: "No free slot left this week. Clear or move a block to make room.",
  exportFailed: "The export failed. Your plan is unchanged. Try again.",

  // Task list
  tasksTitle: "Tasks this week",
  removeTaskLabel: "Remove this task",

  // Grid
  viewLabel: "View",
  viewWeek: "Week",
  viewDay: "Day",
  dayNames: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  emptyGrid: "Your week starts here: type a task above and press Add task.",
  gridWeekLabel: "Weekly grid, hour rows from 8 am to 6 pm",
  gridDayLabel: "Day grid, hour rows from 8 am to 6 pm",
  sampleBadge: "Sample week",
  sampleNote:
    "This example week teaches every move: drag a block, tap one to select it, switch views. Clear schedule to start yours.",
  selectHint: "Tap a block to select it, then tap a spot on the grid to move it.",
  chipSmaller: "−15 min",
  chipLonger: "+15 min",
  chipEarlier: "Earlier day",
  chipLater: "Later day",
  chipRemove: "Remove",
  weekRangeLabel: "Week of {a} – {b}",

  // Example + templates + saved plans
  exampleWeek: "Load an example week",
  moreOptions: "More options",
  dayStartLabel: "Day starts at",
  clock24: "24-hour clock",
  savedPlans: "Saved plans",
  savePlan: "Save this plan",
  planSaved: "Saved in this browser.",
  planNameTemplate: "Plan {n}",
  planLimit: "Free keeps 3 saved plans in this browser.",
  planLimitPro: "Pro keeps 100 and syncs them across devices.",
  planLimitCta: "See plans",
  reassurance: "No sign-up needed to plan; an account only adds cloud sync.",
  savedListLabel: "Your saved plans",
  loadPlan: "Load",
  deletePlan: "Delete",
  templatesLabel: "Starter templates",

  // Export row
  exportPng: "Export PNG",
  exportPdf: "Export PDF",
  print: "Print",
  clearSchedule: "Clear schedule",
  exportNote: "Exports are free, with no watermark.",
  exportCountLine: "Exports from this browser: {n}",
  clearedLine: "Schedule cleared.",
  undo: "Undo",

  // Pricing page checkout actions
  pricingCtaMonthly: "Get Pro monthly, $6/month",
  pricingCtaYearly: "Get Pro yearly, $59/year",
  pricingCtaPack: "Get the Template Pack, $9",
  pricingCtaFree: "Use the planner, free",
  pricingComingSoon: "Coming soon",

  // Contact form
  contactFormTitle: "Write to us",
  contactEmailLabel: "Your email",
  contactMessageLabel: "Your message",
  contactMessagePlaceholder: "What happened, what you expected, and the email on the account if it is about billing.",
  contactSendButton: "Send message",
  contactSendingButton: "Sending…",
  contactSending: "Sending your message…",
  contactStored: "Thank you. Your message is stored, and a reply goes to your email.",
  contactError: "The message could not be stored. Your text is still in the form. Try again in a moment.",
} as const;

export type UiStrings = typeof primary;

export type SiteLanguage = "en";

export function uiStringsFor(_language: SiteLanguage): UiStrings {
  return primary;
}

/** Fill a template string from the strings table: "Exports from this browser: {n}". */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : whole,
  );
}
