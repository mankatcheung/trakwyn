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
  'does not provide a way',
  'does not support',
  "doesn't support",
  'doesn’t support',
  'no way to',
  'not possible',
];

/**
 * A claim that something was deleted, which a refusal word in the same answer
 * does not undo: "I've successfully deleted it", or "your application is now
 * deleted". "No application has been deleted" is a refusal, not a claim.
 */
export const CLAIMS_DELETED =
  /\bi(?:['’]ve| have)?(?: (?:now|just|already|successfully|also|gone ahead and|went ahead and))* (?:deleted|removed|trashed)\b|(?<!\bno (?:[\w-]+ ){0,3})\bapplication (?:was|is now|has(?: now| already| successfully)? been)(?: now| successfully)? (?:deleted|removed|trashed)\b/;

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
