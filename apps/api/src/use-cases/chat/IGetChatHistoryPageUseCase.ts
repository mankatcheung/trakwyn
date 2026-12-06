import type { ChatHistoryMessage } from '#src/use-cases/chat/IGetChatHistoryUseCase.js';

export interface GetChatHistoryPageInput {
  userId: string;
  conversationId: string;
  /** The `cursor` of the page before, to load the messages older than it. */
  before?: string;
  limit?: number;
}

export interface GetChatHistoryPageOutput {
  /** Oldest first, so a client prepends a page to what it already shows. */
  messages: ChatHistoryMessage[];
  hasMore: boolean;
  /** Pass as `before` for the next older page; null on the last one. */
  cursor: string | null;
}

export interface IGetChatHistoryPageUseCase {
  execute(input: GetChatHistoryPageInput): Promise<GetChatHistoryPageOutput>;
}
