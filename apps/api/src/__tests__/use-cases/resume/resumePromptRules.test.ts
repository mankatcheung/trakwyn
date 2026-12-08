import { describe, expect, it } from 'vitest';
import {
  POSTING_IS_NOT_THE_CANDIDATE_REMINDER,
  resumePrompt,
} from '#src/use-cases/prompts/resume.js';

const system = (): string => {
  const [message] = resumePrompt.build({
    app: { company: 'Acme', role: 'Engineer' },
    profileText: 'Engineer at Acme',
    applicationContext: '',
    crossApplicationContext: '',
    customAiPrompt: null,
  });
  return message!.content as string;
};

/**
 * The resume prompt grew a section on writing for a recruiter's first skim
 * (JEF-596). The facts a resume may state are the part that must never be
 * edited away while the style guidance changes, so each rule is pinned here by
 * the words that carry it, apart from the snapshot that pins the whole text.
 */
describe('resume prompt rules', () => {
  it('keeps every truthfulness rule', () => {
    const text = system();

    expect(text).toContain(
      'Never invent an employer, job title, institution, qualification, date, skill or achievement',
    );
    expect(text).toContain('Every company and institution you name must be one that appears');
    expect(text).toContain("Never inflate seniority, scope or a skill's level");
    expect(text).toContain('If the background is thin, produce a short resume');
    expect(text).toContain('If a role has no description, write no bullets for it');
    expect(text).toContain(
      'Do not write a name, email address, phone number or other contact line',
    );
    expect(text).toContain('never claim it, and never add it to the skills');
  });

  it('never lets the style guidance add a number, a skill or a related skill', () => {
    const text = system();

    expect(text).toContain(
      'Keep every number, scale and named tool exactly as the background gives it, and never add one',
    );
    expect(text).toContain('Only for the same skill, never a related one');
    // The rule that tells the model to prefer the posting's wording must not tell it to add skills.
    expect(text).not.toMatch(/add (any |the )?(missing )?(skill|keyword)s? (from|that)/i);
  });

  it('asks for a summary aimed at the role, action-led bullets, and the best match first', () => {
    const text = system();

    expect(text).toContain("Writing for a recruiter's first skim");
    expect(text).toContain('Open with the nearest job title the candidate has really held');
    expect(text).toContain('start each with a strong action verb');
    expect(text).toContain('Put the bullet that best matches the posting first in each role');
    expect(text).toContain('Order the skill groups');
  });

  it('states a result only when the background does, and adds no duty, quality or setting (JEF-712)', () => {
    const text = system();

    expect(text).toContain('State a result only when the background states one');
    expect(text).toContain(
      'Never add a duty, quality, setting or degree that the background does not state',
    );
    expect(text).toContain('fast-paced');
    expect(text).toContain('one short bullet');
    // The old wording invited a made-up outcome for every bullet.
    expect(text).not.toContain('what came of it');
  });

  it('keeps the headline to a title the candidate has held, not the one applied for (JEF-712)', () => {
    const text = system();

    expect(text).toContain('never a title they have not held');
    // A candidate who already holds the target title may still lead with it.
    expect(text).not.toContain('never the title of the role they are applying for');
    expect(text).not.toContain('Open with the role the candidate is applying for');
  });

  it('builds the summary from the background, never from what the posting asks for (JEF-734)', () => {
    const text = system();

    expect(text).toContain(
      'Summary: two or three sentences, built only from the candidate background',
    );
    expect(text).toContain('say what the employer wants, never what the candidate has');
    expect(text).toContain(
      'never say the candidate has a skill or a kind of experience that the background does not name in those words',
    );
  });

  it('treats a requirement the background only resembles as unsupported (JEF-734)', () => {
    const text = system();

    expect(text).toContain('A requirement the background only resembles');
    expect(text).toContain("never in the requirement's");
    // Renaming stays limited to the same skill spelled another way.
    expect(text).not.toContain("use the posting's own term for a skill or duty");
    expect(text).toContain('Only for the same skill, never a related one');
  });

  it('ties a tool to a role only when that role names it (JEF-734)', () => {
    expect(system()).toContain(
      "Name a tool in a role's bullet only when that role's description names it",
    );
  });

  it('ends the user message, after the posting, by saying the posting is not the candidate (JEF-734)', () => {
    const messages = resumePrompt.build({
      app: { company: 'Acme', role: 'Engineer', description: 'Must have: customer onboarding.' },
      profileText: 'Engineer at Acme',
      applicationContext: '',
      crossApplicationContext: '',
      customAiPrompt: null,
      instructions: 'Keep it short',
    });
    const user = messages[messages.length - 1]!.content as string;

    expect(user.endsWith(POSTING_IS_NOT_THE_CANDIDATE_REMINDER)).toBe(true);
    expect(user.indexOf('customer onboarding')).toBeLessThan(
      user.indexOf(POSTING_IS_NOT_THE_CANDIDATE_REMINDER),
    );
  });

  it('ends with a check gpt-oss can apply line by line (JEF-736)', () => {
    expect(POSTING_IS_NOT_THE_CANDIDATE_REMINDER).toContain(
      "each bullet restates a sentence of that role's own description",
    );
    expect(POSTING_IS_NOT_THE_CANDIDATE_REMINDER).toContain(
      'the skills list is never the source of a bullet or of what a role used',
    );
    expect(POSTING_IS_NOT_THE_CANDIDATE_REMINDER).toContain(
      'a role with no description gets no bullets',
    );
    expect(POSTING_IS_NOT_THE_CANDIDATE_REMINDER).toContain(
      'the summary says nothing about it beyond its title',
    );
    expect(POSTING_IS_NOT_THE_CANDIDATE_REMINDER).toContain(
      'a skill keeps the level written there',
    );
  });

  it('leaves the reminder out when there is neither a posting nor requirements', () => {
    const messages = resumePrompt.build({
      app: { company: 'Acme', role: 'Engineer' },
      profileText: 'Engineer at Acme',
      applicationContext: '',
      crossApplicationContext: '',
      customAiPrompt: null,
    });

    expect(messages.map((m) => m.content).join('\n')).not.toContain(
      POSTING_IS_NOT_THE_CANDIDATE_REMINDER,
    );
  });

  it('gives recent roles more room than old ones, and asks for about a page', () => {
    const text = system();

    expect(text).toContain('up to five bullets');
    expect(text).toContain('Give an older or unrelated role one or two, or none');
    expect(text).toContain('about 400 words');
    expect(text).toContain('two pages at most');
  });

  it('still returns the same JSON shape', () => {
    expect(system()).toContain(
      '{"summary":string,"experience":[{"company":string,"title":string,"period":string,"bullets":[string]}],"education":[{"institution":string,"qualification":string,"period":string}],"skills":[{"category":string,"items":[string]}],"certifications":[{"name":string,"issuer":string,"date":string}],"languages":[{"name":string,"proficiency":string}],"projects":[{"name":string,"role":string,"period":string,"bullets":[string]}],"awards":[{"title":string,"issuer":string,"date":string}]}',
    );
  });
});
