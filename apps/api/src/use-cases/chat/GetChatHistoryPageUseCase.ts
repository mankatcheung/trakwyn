import type { IMessageRepository } from '#src/use-cases/ports/IMessageRepository.js';
import type { IConversationRepository } from '#src/use-cases/ports/IConversationRepository.js';
import type { IAiFeedbackRepository } from '#src/use-cases/ports/IAiFeedbackRepository.js';
import type { IChatActionProposalRepository } from '#src/use-cases/ports/IChatActionProposalRepository.js';
import { CHAT } from '#src/use-cases/constants.js';
import {
  assertOwnsConversation,
  attachProposalsAndRatings,
} from '#src/use-cases/chat/chatHistoryShared.js';
import type {
  IGetChatHistoryPageUseCase,
  GetChatHistoryPageInput,
  GetChatHistoryPageOutput,
} from '#src/use-cases/chat/IGetChatHistoryPageUseCase.js';

interface Deps {
  messageRepository: IMessageRepository;
  conversationRepository: IConversationRepository;
  chatActionProposalRepository: IChatActionProposalRepository;
  aiFeedbackRepository: IAiFeedbackRepository;
}

/**
 * One page of the conversation a client shows, newest first and then back in
 * time (JEF-730). What `GetChatHistoryUseCase` does for the whole history, but
 * the proposals and ratings are read only for the messages on the page.
 */
export class GetChatHistoryPageUseCase implements IGetChatHistoryPageUseCase {
  constructor(private readonly deps: Deps) {}

  async execute(input: GetChatHistoryPageInput): Promise<GetChatHistoryPageOutput> {
    await assertOwnsConversation(this.deps.conversationRepository, input);

    const limit = Math.max(
      1,
      Math.min(input.limit ?? CHAT.HISTORY_PAGE_SIZE, CHAT.HISTORY_PAGE_MAX),
    );
    const { messages, hasMore } = await this.deps.messageRepository.findPageByConversationId(
      input.conversationId,
      { before: input.before, limit },
    );

    const proposals = await this.deps.chatActionProposalRepository.findAllByMessageIds(
      input.conversationId,
      messages.map((m) => m.id),
    );
    return {
      messages: await attachProposalsAndRatings(
        this.deps.aiFeedbackRepository,
        input.userId,
        messages,
        proposals,
      ),
      hasMore,
      cursor: hasMore ? messages[0].id : null,
    };
  }
}
