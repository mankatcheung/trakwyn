/**
 * The instant the seed data's relative dates are written against ("14 days ago"
 * is `SEED_ANCHOR - 14 * dayMs`). The seed steps move them to the run's `now`,
 * so a seed pinned with `SEED_NOW` shows the same dates on any day.
 */
export const SEED_ANCHOR = Date.now();

export const fromAnchor = (date: Date, now: Date): Date =>
  new Date(date.getTime() + (now.getTime() - SEED_ANCHOR));

export const fromAnchorOrNull = (date: Date | null, now: Date): Date | null =>
  date && fromAnchor(date, now);
