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
 */
export const CHANGELOG: ChangelogEntry[] = [];
