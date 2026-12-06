import { builder } from '#src/http/schema/builder.js';
import { AiRatingRef } from '#src/http/schema/types/AiRatingType.js';
import type {
  ChatActionProposalDTO,
  MessageDTO,
} from '#src/interface-adapters/mappers/MessageMapper.js';

export const ChatActionProposalRef = builder.objectRef<ChatActionProposalDTO>('ChatActionProposal');

/**
 * A write the assistant proposed (JEF-469). `status` is `pending`,
 * `confirmed`, `dismissed`, `expired` or `failed`; `error` says why a
 * confirmed change failed.
 */
builder.objectType(ChatActionProposalRef, {
  fields: (t) => ({
    id: t.exposeString('id'),
    toolName: t.exposeString('toolName'),
    summary: t.exposeString('summary'),
    status: t.exposeString('status'),
    error: t.exposeString('error', { nullable: true }),
  }),
});

export type ChatHistoryPageDTO = {
  messages: MessageDTO[];
  hasMore: boolean;
  cursor: string | null;
};

export const MessageRef = builder.objectRef<MessageDTO>('Message');

builder.objectType(MessageRef, {
  fields: (t) => ({
    id: t.exposeString('id'),
    role: t.exposeString('role'),
    content: t.exposeString('content'),
    createdAt: t.exposeString('createdAt'),
    proposals: t.field({ type: [ChatActionProposalRef], resolve: (m) => m.proposals }),
    myRating: t.field({ type: AiRatingRef, nullable: true, resolve: (m) => m.myRating }),
  }),
});

export const ChatHistoryPageRef = builder.objectRef<ChatHistoryPageDTO>('ChatHistoryPage');

/**
 * One page of a conversation (JEF-730): `messages` oldest first, so a client
 * prepends it to what it shows. `cursor` is the `before` for the next older
 * page, and null once `hasMore` is false.
 */
builder.objectType(ChatHistoryPageRef, {
  fields: (t) => ({
    messages: t.field({ type: [MessageRef], resolve: (p) => p.messages }),
    hasMore: t.exposeBoolean('hasMore'),
    cursor: t.exposeString('cursor', { nullable: true }),
  }),
});
