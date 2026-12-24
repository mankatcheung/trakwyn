/** A real person's words, published with their permission (JEF-516). */
export interface Testimonial {
  /** Names the copy in all five bundles: `landing.proof.<id>.quote` and `landing.proof.<id>.role`. */
  id: string;
  /** Shown exactly as the person asked: a first name and initial, or initials. */
  name: string;
  /** The language they wrote in. Pages in the other one show a labelled translation. */
  writtenIn: 'en' | 'zh';
  /** Where the words came from. */
  source: 'message' | 'in-app' | 'chrome-web-store';
  /** The day they agreed to be quoted, as YYYY-MM-DD. */
  agreedOn: string;
}

/**
 * The quotes under the landing hero, in the order they are shown. Never add an
 * invented or placeholder one: with an empty list the section is not rendered.
 *
 * Name any tie to Trakwyn (a friend, a colleague, free Pro) in the role. This
 * repository is public, so each person's message and contact details stay with
 * the maintainer and never go in here. To withdraw a quote, delete its copy from
 * every bundle too, because browsers download the bundles.
 */
export const TESTIMONIALS: readonly Testimonial[] = [];
