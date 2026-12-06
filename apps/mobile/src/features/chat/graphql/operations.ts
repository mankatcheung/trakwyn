// Hand-written to match apps/web's assistant/-shared.ts field-for-field —
// codegen is still deferred for apps/mobile (see JEF-261/262).

const CONVERSATION_FIELDS = `
  id
  title
  llmProvider
  llmModel
  createdAt
  updatedAt
`;

export const CONVERSATIONS_QUERY = `
  query Conversations {
    conversations {
      ${CONVERSATION_FIELDS}
    }
  }
`;

/** One page of a conversation, newest first and then back in time (JEF-730). */
export const CHAT_HISTORY_PAGE_QUERY = `
  query ChatHistoryPage($conversationId: ID!, $before: String) {
    chatHistoryPage(conversationId: $conversationId, before: $before) {
      hasMore
      cursor
      messages {
        id
        role
        content
        createdAt
        myRating {
          rating
          reason
        }
        proposals {
          id
          toolName
          summary
          status
          error
        }
      }
    }
  }
`;

const PROPOSAL_FIELDS = `
  id
  toolName
  summary
  status
  error
`;

/** Applies a write the assistant proposed (JEF-469). The server runs what it saved; the app sends only the id. */
export const CONFIRM_CHAT_ACTION_MUTATION = `
  mutation ConfirmChatAction($id: ID!) {
    confirmChatAction(id: $id) {
      ${PROPOSAL_FIELDS}
    }
  }
`;

export const DISMISS_CHAT_ACTION_MUTATION = `
  mutation DismissChatAction($id: ID!) {
    dismissChatAction(id: $id) {
      ${PROPOSAL_FIELDS}
    }
  }
`;

/** Thumbs up/down on an assistant reply (JEF-547). The API stores which model wrote it, never the text. */
export const RATE_AI_OUTPUT_MUTATION = `
  mutation RateAiOutput(
    $targetKind: AiFeedbackTarget!
    $targetId: ID!
    $rating: AiFeedbackRating!
    $reason: AiFeedbackReason
  ) {
    rateAiOutput(targetKind: $targetKind, targetId: $targetId, rating: $rating, reason: $reason) {
      rating
      reason
    }
  }
`;

export const CLEAR_AI_OUTPUT_RATING_MUTATION = `
  mutation ClearAiOutputRating($targetKind: AiFeedbackTarget!, $targetId: ID!) {
    clearAiOutputRating(targetKind: $targetKind, targetId: $targetId)
  }
`;

export const CREATE_CONVERSATION_MUTATION = `
  mutation CreateConversation($provider: String, $model: String) {
    createConversation(provider: $provider, model: $model) {
      ${CONVERSATION_FIELDS}
    }
  }
`;

export const DELETE_CONVERSATION_MUTATION = `
  mutation DeleteConversation($id: ID!) {
    deleteConversation(id: $id)
  }
`;
