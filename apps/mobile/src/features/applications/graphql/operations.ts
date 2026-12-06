// Hand-written to match apps/web/src/features/applications/graphql/{applicationsPageQueries,applicationMutations}.ts
// field-for-field. Codegen (JEF-261's stack decision) isn't wired up yet for
// apps/mobile — see the mobile app README/ticket follow-up — so these stay
// hand-typed in ../types.ts until then.

const APPLICATION_FIELDS = `
  id
  company
  role
  status
  jobUrl
  location
  salaryRange
  description
  appliedAt
  starred
  source
  followUpAt
  tags
  createdAt
  updatedAt
  deletedAt
  purgeAt
  boardPosition
  likelyGhosted
`;

export const APPLICATIONS_QUERY = `
  query Applications($status: ApplicationStatus) {
    applications(status: $status) {
      ${APPLICATION_FIELDS}
    }
  }
`;

// The cursor-paged list (JEF-731). Mirrors `ApplicationsPage` in
// apps/web/src/features/applications/graphql/applicationsPageQueries.ts, with the
// same fields as `Applications` so both hand back an `Application`.
export const APPLICATIONS_PAGE_QUERY = `
  query ApplicationsPage(
    $status: ApplicationStatus
    $starred: Boolean
    $search: String
    $cursor: String
    $limit: Int
    $likelyGhosted: Boolean
  ) {
    applicationsPage(
      status: $status
      starred: $starred
      search: $search
      cursor: $cursor
      limit: $limit
      likelyGhosted: $likelyGhosted
    ) {
      hasNextPage
      nextCursor
      items {
        ${APPLICATION_FIELDS}
      }
    }
  }
`;

export const APPLICATION_QUERY = `
  query Application($id: ID!) {
    application(id: $id) {
      ${APPLICATION_FIELDS}
    }
  }
`;

export const TRASHED_APPLICATIONS_QUERY = `
  query TrashedApplications {
    trashedApplications {
      ${APPLICATION_FIELDS}
    }
  }
`;

export const CREATE_APPLICATION_MUTATION = `
  mutation CreateApplication($input: CreateApplicationInput!) {
    createApplication(input: $input) {
      ${APPLICATION_FIELDS}
    }
  }
`;

export const UPDATE_APPLICATION_MUTATION = `
  mutation UpdateApplication($id: ID!, $input: UpdateApplicationInput!) {
    updateApplication(id: $id, input: $input) {
      ${APPLICATION_FIELDS}
    }
  }
`;

export const DELETE_APPLICATION_MUTATION = `
  mutation DeleteApplication($id: ID!) {
    deleteApplication(id: $id)
  }
`;

export const RESTORE_APPLICATION_MUTATION = `
  mutation RestoreApplication($id: ID!) {
    restoreApplication(id: $id)
  }
`;

export const PERMANENTLY_DELETE_APPLICATION_MUTATION = `
  mutation PermanentlyDeleteApplication($id: ID!) {
    permanentlyDeleteApplication(id: $id)
  }
`;

export const MOVE_APPLICATION_ON_BOARD_MUTATION = `
  mutation MoveApplicationOnBoard($input: MoveApplicationOnBoardInput!) {
    moveApplicationOnBoard(input: $input) {
      id
      status
      boardPosition
    }
  }
`;

export const APPLICATION_HEALTH_SCORE_QUERY = `
  query ApplicationHealthScore($applicationId: ID!) {
    applicationHealthScore(applicationId: $applicationId) {
      score
      label
      criteria {
        key
        label
        points
        earned
        met
      }
    }
  }
`;

export const APPLICATION_SECTION_COUNTS_QUERY = `
  query ApplicationSectionCounts($id: ID!) {
    application(id: $id) {
      id
      sectionCounts {
        notes
        interviews
        contacts
        offers
        companyBriefing
      }
    }
  }
`;

export const ACTIVITY_LOGS_PAGE_QUERY = `
  query ActivityLogsPage($applicationId: ID!, $cursor: String, $limit: Int) {
    activityLogsPage(applicationId: $applicationId, cursor: $cursor, limit: $limit) {
      items {
        id
        eventType
        payload
        createdAt
      }
      nextCursor
      hasNextPage
    }
  }
`;
