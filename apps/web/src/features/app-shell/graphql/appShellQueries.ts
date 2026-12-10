import { graphql } from '#/graphql/generated';

/** The one document the app shell owns: the avatar and role for the sidebar. */
export const AVATAR_QUERY = graphql(`
  query AccountAvatar {
    me {
      avatarUrl
      role
    }
  }
`);
