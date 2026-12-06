import type { AiGeneration } from '#src/domain/aiFeedback/AiFeedback.js';
import type { Message, MessageRole } from '#src/domain/message/Message.js';

export interface CreateMessageData {
  id: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  toolTrace?: string | null;
  /** Which model and prompt wrote an assistant reply (JEF-547). */
  generation?: AiGeneration | null;
}

export interface FindMessagesPageOptions {
  /** Id of the oldest message the caller already has; the page ends just before it. */
  before?: string;
  limit: number;
}

export interface MessagesPage {
  /** Oldest first, like `findAllByConversationId`. */
  messages: Message[];
  /** True when older messages remain past this page. */
  hasMore: boolean;
}

export interface IMessageRepository {
  create(data: CreateMessageData): Promise<Message>;
  findById(id: string): Promise<Message | null>;
  findAllByConversationId(conversationId: string): Promise<Message[]>;
  /**
   * One page of what the user sees, walking back from the newest message
   * (JEF-730). `system` notes are left out in the query so a page is never
   * short because of them. A `before` that is not a message of this
   * conversation, such as one trimmed since, yields an empty last page.
   */
  findPageByConversationId(
    conversationId: string,
    options: FindMessagesPageOptions,
  ): Promise<MessagesPage>;
  /**
   * Deletes all but the newest `keep` messages of a conversation (JEF-339).
   * The model is only shown the last `CHAT.MAX_HISTORY_MESSAGES`, so what this
   * drops was stored but never read.
   */
  trimToLatest(conversationId: string, keep: number): Promise<void>;
}
