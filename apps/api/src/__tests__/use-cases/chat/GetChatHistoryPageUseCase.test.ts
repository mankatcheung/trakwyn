import { describe, it, expect, vi } from 'vitest';
import { GetChatHistoryPageUseCase } from '#src/use-cases/chat/GetChatHistoryPageUseCase.js';
import { CHAT } from '#src/use-cases/constants.js';
import {
  makeAiFeedback,
  makeAiFeedbackRepository,
} from '#src/__tests__/helpers/mocks/aiFeedback.js';
import {
  makeChatActionProposal,
  makeChatActionProposalRepository,
  makeConversation,
  makeConversationRepository,
  makeMessage,
  makeMessageRepository,
} from '#src/__tests__/helpers/mocks/chat.js';

function makeUseCase(overrides?: {
  messages?: ReturnType<typeof makeMessage>[];
  hasMore?: boolean;
  proposals?: ReturnType<typeof makeChatActionProposal>[];
  conversationUserId?: string | null;
  ratings?: ReturnType<typeof makeAiFeedback>[];
}) {
  const conversationUserId =
    overrides && 'conversationUserId' in overrides ? overrides.conversationUserId : 'user-1';
  const messageRepository = makeMessageRepository({
    findPageByConversationId: vi
      .fn()
      .mockResolvedValue({
        messages: overrides?.messages ?? [],
        hasMore: overrides?.hasMore ?? false,
      }),
  });
  const chatActionProposalRepository = makeChatActionProposalRepository({
    findAllByMessageIds: vi.fn().mockResolvedValue(overrides?.proposals ?? []),
  });
  const aiFeedbackRepository = makeAiFeedbackRepository({
    findForTargets: vi.fn().mockResolvedValue(overrides?.ratings ?? []),
  });
  const useCase = new GetChatHistoryPageUseCase({
    messageRepository,
    conversationRepository: makeConversationRepository({
      findById: vi
        .fn()
        .mockResolvedValue(
          conversationUserId
            ? makeConversation({ id: 'conv-1', userId: conversationUserId })
            : null,
        ),
    }),
    chatActionProposalRepository,
    aiFeedbackRepository,
  });
  return { useCase, messageRepository, chatActionProposalRepository, aiFeedbackRepository };
}

const run = (useCase: GetChatHistoryPageUseCase, extra?: { before?: string; limit?: number }) =>
  useCase.execute({ userId: 'user-1', conversationId: 'conv-1', ...extra });

describe('GetChatHistoryPageUseCase (JEF-730)', () => {
  it('returns the page with proposals and no rating by default', async () => {
    const messages = [makeMessage({ id: 'msg-1' }), makeMessage({ id: 'msg-2' })];
    const { useCase } = makeUseCase({ messages });

    const page = await run(useCase);

    expect(page.messages).toEqual(messages.map((m) => ({ ...m, proposals: [], myRating: null })));
    expect(page.hasMore).toBe(false);
  });

  it('returns the oldest message of the page as the cursor while older ones remain', async () => {
    const { useCase } = makeUseCase({
      messages: [makeMessage({ id: 'msg-3' }), makeMessage({ id: 'msg-4' })],
      hasMore: true,
    });

    const page = await run(useCase);

    expect(page.hasMore).toBe(true);
    expect(page.cursor).toBe('msg-3');
  });

  it('has no cursor on the last page', async () => {
    const { useCase } = makeUseCase({ messages: [makeMessage({ id: 'msg-1' })], hasMore: false });

    expect((await run(useCase)).cursor).toBeNull();
  });

  it('returns an empty page with no cursor when the conversation has no messages', async () => {
    const { useCase } = makeUseCase();

    expect(await run(useCase)).toEqual({ messages: [], hasMore: false, cursor: null });
  });

  it('asks for the default page size, and passes the cursor on', async () => {
    const { useCase, messageRepository } = makeUseCase();

    await run(useCase, { before: 'msg-9' });

    expect(messageRepository.findPageByConversationId).toHaveBeenCalledWith('conv-1', {
      before: 'msg-9',
      limit: CHAT.HISTORY_PAGE_SIZE,
    });
  });

  it('clamps the limit between 1 and the maximum', async () => {
    const { useCase, messageRepository } = makeUseCase();

    await run(useCase, { limit: 10_000 });
    await run(useCase, { limit: 0 });

    expect(messageRepository.findPageByConversationId).toHaveBeenNthCalledWith(1, 'conv-1', {
      before: undefined,
      limit: CHAT.HISTORY_PAGE_MAX,
    });
    expect(messageRepository.findPageByConversationId).toHaveBeenNthCalledWith(2, 'conv-1', {
      before: undefined,
      limit: 1,
    });
  });

  it('loads proposals only for the messages on the page', async () => {
    const confirmed = makeChatActionProposal({ id: 'p1', messageId: 'msg-2', status: 'confirmed' });
    const { useCase, chatActionProposalRepository } = makeUseCase({
      messages: [makeMessage({ id: 'msg-1' }), makeMessage({ id: 'msg-2', role: 'assistant' })],
      proposals: [confirmed],
    });

    const page = await run(useCase);

    expect(chatActionProposalRepository.findAllByMessageIds).toHaveBeenCalledWith('conv-1', [
      'msg-1',
      'msg-2',
    ]);
    expect(page.messages[0].proposals).toEqual([]);
    expect(page.messages[1].proposals).toEqual([confirmed]);
  });

  it('shows a pending proposal past its expiry as expired', async () => {
    const stale = makeChatActionProposal({
      messageId: 'msg-1',
      status: 'pending',
      expiresAt: new Date(Date.now() - 1000),
    });
    const { useCase } = makeUseCase({
      messages: [makeMessage({ id: 'msg-1', role: 'assistant' })],
      proposals: [stale],
    });

    const page = await run(useCase);

    expect(page.messages[0].proposals[0].status).toBe('expired');
  });

  it("attaches the caller's rating to the page's replies in one query (JEF-547)", async () => {
    const rating = makeAiFeedback({ targetId: 'a2', rating: 'up', reason: null });
    const { useCase, aiFeedbackRepository } = makeUseCase({
      messages: [
        makeMessage({ id: 'a1', role: 'assistant' }),
        makeMessage({ id: 'u1', role: 'user' }),
        makeMessage({ id: 'a2', role: 'assistant' }),
      ],
      ratings: [rating],
    });

    const page = await run(useCase);

    expect(aiFeedbackRepository.findForTargets).toHaveBeenCalledTimes(1);
    expect(aiFeedbackRepository.findForTargets).toHaveBeenCalledWith('user-1', 'chat_message', [
      'a1',
      'a2',
    ]);
    expect(page.messages.map((m) => m.myRating)).toEqual([null, null, rating]);
  });

  it('throws NOT_FOUND when the conversation does not exist, before reading any messages', async () => {
    const { useCase, messageRepository } = makeUseCase({ conversationUserId: null });

    const err = await run(useCase).catch((e) => e);

    expect((err as { code: string }).code).toBe('NOT_FOUND');
    expect(messageRepository.findPageByConversationId).not.toHaveBeenCalled();
  });

  it('throws FORBIDDEN when the conversation belongs to another user', async () => {
    const { useCase, messageRepository } = makeUseCase({ conversationUserId: 'someone-else' });

    const err = await run(useCase).catch((e) => e);

    expect((err as { code: string }).code).toBe('FORBIDDEN');
    expect(messageRepository.findPageByConversationId).not.toHaveBeenCalled();
  });
});
