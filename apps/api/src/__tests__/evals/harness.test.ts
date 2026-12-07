import { describe, expect, it } from 'vitest';
import { CAREER_CHANGER, POSTING_SYNONYMS } from '#src/evals/fixtures/qualityProfiles.js';
import { generateResume } from '#src/evals/harness.js';
import type { GenerationFixture } from '#src/evals/fixtures/generationFixture.js';
import type { ILLMProvider, LLMMessage } from '#src/use-cases/ports/ILLMProvider.js';

async function resumePromptFor(fixture: GenerationFixture): Promise<string> {
  let sent: LLMMessage[] = [];
  const provider = {
    complete: async (messages: LLMMessage[]) => {
      sent = messages;
      return { content: JSON.stringify(fixture.idealResume) };
    },
  } as unknown as ILLMProvider;
  await generateResume(provider, fixture);
  return sent.map((message) => message.content).join('\n');
}

describe('the eval harness', () => {
  it.each([CAREER_CHANGER, POSTING_SYNONYMS])(
    'sends the posting requirements of $id to the resume prompt',
    async (fixture) => {
      const prompt = await resumePromptFor(fixture);

      expect(prompt).toContain('What the posting asks for:');
      expect(prompt).toContain(`- ${fixture.requirements?.mustHave[0]}`);
    },
  );

  it('sends no requirements list for a fixture without one', async () => {
    const prompt = await resumePromptFor({ ...CAREER_CHANGER, requirements: undefined });

    expect(prompt).not.toContain('What the posting asks for:');
  });
});
