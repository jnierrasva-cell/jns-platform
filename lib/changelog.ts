export type ChangelogType = "New" | "Improved" | "Fixed";

export type ChangelogEntry = {
  /** Date the change was finalized for production, YYYY-MM-DD. */
  implementedDate: string;
  title: string;
  type: ChangelogType;
  summary: string;
};

/**
 * Public changelog. Add an entry only when the owner explicitly confirms
 * a feature, improvement, or fix is finished. Do not log drafts, failed
 * builds, or multiple renditions of the same change.
 *
 * Dates below are production ship dates from Vercel deployments on main,
 * not the day work started.
 */
export const CHANGELOG: ChangelogEntry[] = [
  {
    implementedDate: "2026-12-08",
    title: "Financials: invoices, margin, and categories",
    type: "Improved",
    summary:
      "Financials now tracks open invoices alongside income and payables, shows margin and an optional set-aside, and lets you filter income by category. Trend can show quarter and year-to-date, and the CSV includes receivables.",
  },
  {
    implementedDate: "2026-08-15",
    title: "JNS is live",
    type: "New",
    summary:
      "The public site, login, and the first workspace shell went live on production.",
  },
  {
    implementedDate: "2026-09-01",
    title: "Workspaces, invites, and approval",
    type: "New",
    summary:
      "Owners can set up a business workspace, invite the team, and new accounts go through approval before they get in.",
  },
  {
    implementedDate: "2026-09-05",
    title: "Email rules",
    type: "New",
    summary:
      "You can decide which inbound emails get a reply, instead of treating every message as a lead.",
  },
  {
    implementedDate: "2026-09-08",
    title: "Bookings, calendar, and SMS reminders",
    type: "New",
    summary:
      "Share a public booking page, sync appointments to Google Calendar, and send SMS reminders from your own Twilio account.",
  },
  {
    implementedDate: "2026-09-09",
    title: "Intake forms and pipeline",
    type: "New",
    summary:
      "Published forms create client records, and people can move through pipeline stages on the same contact.",
  },
  {
    implementedDate: "2026-09-10",
    title: "Needs review inbox",
    type: "Improved",
    summary:
      "Unknown emails stay in Needs review until you attach them or add a rule, so the client list stays clean.",
  },
  {
    implementedDate: "2026-09-14",
    title: "Class software sync",
    type: "New",
    summary:
      "Workspaces that use class software can sync schedules into the same calendar and client flow.",
  },
  {
    implementedDate: "2026-10-21",
    title: "Paid plans",
    type: "New",
    summary:
      "Starter, Pro, and Business plans can be activated with card checkout. Philippine bank or e-wallet stays available as a manual option.",
  },
  {
    implementedDate: "2026-11-06",
    title: "14-day Pro trial",
    type: "New",
    summary:
      "New workspaces start a 14-day Pro trial with no card. After that, Free keeps contacts, bookings, and email rules.",
  },
  {
    implementedDate: "2026-11-18",
    title: "Sign in with Google",
    type: "Improved",
    summary:
      "You can create an account or sign in with Google. Email and password still work.",
  },
  {
    implementedDate: "2026-11-19",
    title: "Tasks",
    type: "New",
    summary:
      "Assign work, comment, and get due or overdue reminders without leaving the workspace.",
  },
  {
    implementedDate: "2026-11-21",
    title: "Automations",
    type: "New",
    summary:
      "Workflows can react to task and contact events, with delays, branches, and failure alerts to admins.",
  },
  {
    implementedDate: "2026-11-24",
    title: "Multiple workspaces",
    type: "New",
    summary:
      "One account can run more than one workspace, with its own plan, team, and switcher.",
  },
  {
    implementedDate: "2026-11-25",
    title: "Financials",
    type: "New",
    summary:
      "Owners can track income, recurring items, and monthly numbers inside the workspace. Access is limited to the owner unless granted.",
  },
  {
    implementedDate: "2026-11-27",
    title: "Safer public forms and invites",
    type: "Improved",
    summary:
      "Public forms and booking pages resolve the business from the link itself, and invites check seat limits before they are sent.",
  },
  {
    implementedDate: "2026-11-28",
    title: "Admin overview",
    type: "Improved",
    summary:
      "Platform admins get a cleaner overview of workspaces, plans, and people that need attention.",
  },
  {
    implementedDate: "2026-12-02",
    title: "Clearer homepage",
    type: "Improved",
    summary:
      "The homepage now says what JNS does in the first screen, for local service businesses, without a product screenshot.",
  },
  {
    implementedDate: "2026-12-02",
    title: "Faster first setup",
    type: "Improved",
    summary:
      "New workspaces are guided to get the first client in through a form or booking page. Email automation is optional after that.",
  },
  {
    implementedDate: "2026-12-02",
    title: "Form colors",
    type: "New",
    summary:
      "Each public form can use its own accent and background color, including a custom hex code. Button and label text stay readable.",
  },
  {
    implementedDate: "2026-12-02",
    title: "What's New",
    type: "New",
    summary:
      "This page lists finished product changes, dated from the production deploy.",
  },
];
