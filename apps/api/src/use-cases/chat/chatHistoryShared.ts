import type { Message } from '#src/domain/message/Message.js';
import type { ChatActionProposal } from '#src/domain/chatActionProposal/ChatActionProposal.js';
import { ForbiddenError, NotFoundError } from '#src/use-cases/errors/DomainError.js';
import { AI_FEEDBACK_TARGET } from '#src/use-cases/constants.js';
import type { IConversationRepository } from '#src/use-cases/ports/IConversationRepository.js';
import type { IAiFeedbackRepository } from '#src/use-cases/ports/IAiFeedbackRepository.js';
import type { ChatHistoryMessage } from '#src/use-cases/chat/IGetChatHistoryUseCase.js';

/** The conversation must exist and be the caller's; anything else is refused before a message is read. */
export async function assertOwnsConversation(
  conversationRepository: IConversationRepository,
  input: { userId: string; conversationId: string },
): Promise<void> {
  const conversation = await conversationRepository.findById(input.conversationId);
  if (!conversation) {
    throw new NotFoundError('Conversation not found');
  }
  if (conversation.userId !== input.userId) {
    throw new ForbiddenError('Forbidden');
  }
}

/**
 * Joins the messages a client shows with their proposals at their current
 * status (JEF-469) and the caller's ratings (JEF-547). `messages` must already
 * exclude `system` rows, the app's notes to the model.
 */
export async function attachProposalsAndRatings(
  aiFeedbackRepository: IAiFeedbackRepository,
  userId: string,
  messages: Message[],
  proposals: ChatActionProposal[],
): Promise<ChatHistoryMessage[]> {
  const now = Date.now();
  // A pending proposal past its expiry is shown as expired, so reopening a
  // conversation never offers a Confirm that would be refused.
  const current = proposals.map((p) =>
    p.status === 'pending' && p.expiresAt.getTime() <= now
      ? { ...p, status: 'expired' as const }
      : p,
  );
  // One query for every reply's rating, so the history makes no N+1 calls (JEF-547).
  const ratings = await aiFeedbackRepository.findForTargets(
    userId,
    AI_FEEDBACK_TARGET.CHAT_MESSAGE,
    messages.filter((m) => m.role === 'assistant').map((m) => m.id),
  );
  const ratingByMessage = new Map(ratings.map((r) => [r.targetId, r]));
  return messages.map((m) => ({
    ...m,
    proposals: current.filter((p) => p.messageId === m.id),
    myRating: ratingByMessage.get(m.id) ?? null,
  }));
}
