import { describe, expect, it } from 'vitest';
import { coverLetterPrompt } from '#src/use-cases/prompts/coverLetter.js';

const build = (profile: string): string =>
  coverLetterPrompt
    .build({
      app: { company: 'Acme', role: 'Engineer' },
      profile,
      resumeText: null,
      applicationContext: '',
      crossApplicationContext: '',
      customAiPrompt: null,
    })
    .map((message) => message.content as string)
    .join('\n');

/**
 * Cover letters invented duties, qualities and results for every candidate in
 * the evals (JEF-712). The rules that stop it are pinned here by their words,
 * apart from the snapshot that pins the whole text.
 */
describe('cover letter prompt rules', () => {
  it('takes facts about the candidate only from their background and resume', () => {
    const text = build('Engineer at Acme');

    expect(text).toContain(
      'facts about the candidate come only from "My background" and "My resume"',
    );
  });

  it('adds no duty, tool, result, number, quality or working style the background does not state', () => {
    const text = build('Engineer at Acme');

    // Named, so the rule cannot attach to the untrusted job description.
    expect(text).toContain('Say only what "My background" and "My resume" state');
    expect(text).toContain('duty, tool, result, number, quality or working style');
    expect(text).toContain('fast-paced');
    expect(text).toContain('proven track record');
  });

  it('puts enthusiasm in the role and company, never in invented experience', () => {
    expect(build('Engineer at Acme')).toContain('interest in the role and the company');
  });

  it('asks for two short paragraphs when the background is thin, and no longer says "compelling"', () => {
    const text = build('Engineer at Acme');

    expect(text).toContain('2 short paragraphs when the background is thin');
    expect(text).not.toContain('compelling');
  });

  it('claims no experience at all when there is no background', () => {
    const text = build('');

    expect(text).toContain('State no experience, skills or achievements');
    expect(text).not.toContain('strong general cover letter');
  });
});
