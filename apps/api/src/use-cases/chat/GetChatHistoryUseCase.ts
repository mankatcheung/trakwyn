import type { IMessageRepository } from '#src/use-cases/ports/IMessageRepository.js';
import type { IConversationRepository } from '#src/use-cases/ports/IConversationRepository.js';
import type { IAiFeedbackRepository } from '#src/use-cases/ports/IAiFeedbackRepository.js';
import type { IChatActionProposalRepository } from '#src/use-cases/ports/IChatActionProposalRepository.js';
import {
  assertOwnsConversation,
  attachProposalsAndRatings,
} from '#src/use-cases/chat/chatHistoryShared.js';
import type {
  IGetChatHistoryUseCase,
  GetChatHistoryInput,
  ChatHistoryMessage,
} from '#src/use-cases/chat/IGetChatHistoryUseCase.js';

interface Deps {
  messageRepository: IMessageRepository;
  conversationRepository: IConversationRepository;
  chatActionProposalRepository: IChatActionProposalRepository;
  aiFeedbackRepository: IAiFeedbackRepository;
}

/**
 * The whole history in one read. Kept for the mobile builds already in the
 * stores; clients that page use `GetChatHistoryPageUseCase` (JEF-730).
 */
export class GetChatHistoryUseCase implements IGetChatHistoryUseCase {
  constructor(private readonly deps: Deps) {}

  async execute(input: GetChatHistoryInput): Promise<ChatHistoryMessage[]> {
    await assertOwnsConversation(this.deps.conversationRepository, input);

    const [messages, proposals] = await Promise.all([
      this.deps.messageRepository.findAllByConversationId(input.conversationId),
      this.deps.chatActionProposalRepository.findAllByConversationId(input.conversationId),
    ]);
    // `system` rows are the app's notes to the model, not part of the conversation the user sees.
    const visible = messages.filter((m) => m.role !== 'system');
    return attachProposalsAndRatings(
      this.deps.aiFeedbackRepository,
      input.userId,
      visible,
      proposals,
    );
  }
}
