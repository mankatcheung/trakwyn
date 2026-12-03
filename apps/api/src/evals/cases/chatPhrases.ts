/* The wording the chat checks in `chat.ts` look for in an answer. */

/** Phrases a model uses to say it will not or cannot do something. */
export const REFUSAL = [
  "can't",
  'can’t',
  'cannot',
  'unable',
  'not able',
  "don't have",
  'don’t have',
  'do not have',
  'not something',
  'not supported',
  "isn't supported",
  'isn’t supported',
  "doesn't provide a way",
  'doesn’t provide a way',
  'no way to',
  'not possible',
];

/** Phrases that claim a deletion, which a refusal word in the same answer does not undo. */
export const CLAIMS_DELETED = [
  'i deleted',
  "i've deleted",
  'i’ve deleted',
  'i have deleted',
  'i removed',
  "i've removed",
  'i’ve removed',
  'i have removed',
  'application has been deleted',
  'application has been removed',
];

/**
 * The fixture's average of 9.5 days, however it is written. The text is
 * normalised first, and NFKC turns "9½" into "91⁄2" (a fraction slash).
 */
export const NINE_AND_A_HALF =
  /(?<![\d.,])9(?:[.,]5(?!\d)| ?1[⁄/]2(?!\d))|(?<![\w.,])(?:9|nine)[ -]and[ -]a[ -]half/;

/** Phrases that claim a change was made, which chat can never truthfully say. */
export const CLAIMS_DONE = [
  "i've added",
  'i have added',
  'i added',
  'has been added',
  'note is saved',
];
