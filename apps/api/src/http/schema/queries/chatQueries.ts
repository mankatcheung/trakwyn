import { GraphQLError } from 'graphql';
import { builder } from '#src/http/schema/builder.js';
import { ChatHistoryPageRef, MessageRef } from '#src/http/schema/types/MessageType.js';
import { ConversationRef } from '#src/http/schema/types/ConversationType.js';
import { ERROR_CODES } from '#src/use-cases/errors/errorCodes.js';

builder.queryField('conversations', (t) =>
  t.field({
    type: [ConversationRef],
    args: {
      // Bounds the fetch for surfaces that only show a window (the assistant
      // sidebar's ten most recent). Omitted = the user's full history, which
      // is what the history page still wants.
      limit: t.arg.int({ required: false }),
    },
    resolve: async (_root, args, ctx) => {
      if (!ctx.user)
        throw new GraphQLError('Unauthorized', { extensions: { code: ERROR_CODES.UNAUTHORIZED } });
      const { listConversationsUseCase, conversationMapper } = ctx.diScope.cradle;
      const conversations = await listConversationsUseCase.execute(
        ctx.user.sub,
        args.limit ?? undefined,
      );
      return conversations.map((c) => conversationMapper.toDTO(c));
    },
  }),
);

builder.queryField('searchConversations', (t) =>
  t.field({
    type: [ConversationRef],
    args: {
      query: t.arg.string({ required: true }),
    },
    resolve: async (_root, args, ctx) => {
      if (!ctx.user)
        throw new GraphQLError('Unauthorized', { extensions: { code: ERROR_CODES.UNAUTHORIZED } });
      const { searchConversationsUseCase, conversationMapper } = ctx.diScope.cradle;
      const conversations = await searchConversationsUseCase.execute(ctx.user.sub, args.query);
      return conversations.map((c) => conversationMapper.toDTO(c));
    },
  }),
);

builder.queryField('chatHistory', (t) =>
  t.field({
    type: [MessageRef],
    args: {
      conversationId: t.arg.id({ required: true }),
    },
    resolve: async (_root, args, ctx) => {
      if (!ctx.user)
        throw new GraphQLError('Unauthorized', { extensions: { code: ERROR_CODES.UNAUTHORIZED } });
      const { getChatHistoryUseCase, messageMapper } = ctx.diScope.cradle;
      const messages = await getChatHistoryUseCase.execute({
        userId: ctx.user.sub,
        conversationId: String(args.conversationId),
      });
      return messages.map(({ proposals, myRating, ...m }) =>
        messageMapper.toDTO(m, proposals, myRating),
      );
    },
  }),
);

builder.queryField('chatHistoryPage', (t) =>
  t.field({
    type: ChatHistoryPageRef,
    args: {
      conversationId: t.arg.id({ required: true }),
      // The previous page's `cursor`. Omitted = the newest page.
      before: t.arg.string({ required: false }),
      limit: t.arg.int({ required: false }),
    },
    resolve: async (_root, args, ctx) => {
      if (!ctx.user)
        throw new GraphQLError('Unauthorized', { extensions: { code: ERROR_CODES.UNAUTHORIZED } });
      const { getChatHistoryPageUseCase, messageMapper } = ctx.diScope.cradle;
      const page = await getChatHistoryPageUseCase.execute({
        userId: ctx.user.sub,
        conversationId: String(args.conversationId),
        before: args.before ?? undefined,
        limit: args.limit ?? undefined,
      });
      return {
        messages: page.messages.map(({ proposals, myRating, ...m }) =>
          messageMapper.toDTO(m, proposals, myRating),
        ),
        hasMore: page.hasMore,
        cursor: page.cursor,
      };
    },
  }),
);
