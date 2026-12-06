export const APPLICATION_STATUSES = [
  'draft',
  'applied',
  'interviewing',
  'offered',
  'accepted',
  'rejected',
  'withdrawn',
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export interface Application {
  id: string;
  company: string;
  role: string;
  status: ApplicationStatus;
  jobUrl: string | null;
  location: string | null;
  salaryRange: string | null;
  description: string | null;
  appliedAt: string | null;
  starred: boolean;
  source: string | null;
  followUpAt: string | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  purgeAt?: string | null;
  /** Rank within its status column on the board, ascending. */
  boardPosition: number;
  likelyGhosted: boolean;
}

/** The filters `applicationsPage` applies on the server. An absent one applies nothing. */
export interface ApplicationsPageFilters {
  status?: ApplicationStatus;
  starred?: boolean;
  search?: string;
  likelyGhosted?: boolean;
}

/** One page of the `applicationsPage` query; `nextCursor` is the cursor for the page after it. */
export interface ApplicationsPage {
  items: Application[];
  hasNextPage: boolean;
  nextCursor: string | null;
}

export interface CreateApplicationInput {
  company: string;
  role: string;
  status?: ApplicationStatus;
  jobUrl?: string;
  location?: string;
  salaryRange?: string;
  description?: string;
}

export type UpdateApplicationInput = Partial<CreateApplicationInput> & {
  starred?: boolean;
  tags?: string[];
  followUpAt?: string | null;
};

export interface HealthScoreCriterion {
  key: string;
  label: string;
  points: number;
  earned: number;
  met: boolean;
}

export interface ApplicationHealthScore {
  score: number;
  label: string;
  criteria: HealthScoreCriterion[];
}

export interface ActivityLog {
  id: string;
  eventType: string;
  payload: string;
  createdAt: string;
}

export interface ActivityLogsPage {
  items: ActivityLog[];
  nextCursor: string | null;
  hasNextPage: boolean;
}

export interface Contact {
  id: string;
  applicationId: string;
  name: string;
  role: string | null;
  email: string | null;
  phone: string | null;
  linkedinUrl: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContactInput {
  name: string;
  role?: string | null;
  email?: string | null;
  phone?: string | null;
  linkedinUrl?: string | null;
  notes?: string | null;
}

/** Which resume a match belongs to: a draft or an uploaded file. */
export type ResumeRef = { documentDraftId: string } | { documentId: string };

export interface ResumeMatch {
  id: string;
  applicationId: string;
  /** Exactly one of the two is set. */
  documentDraftId: string | null;
  documentId: string | null;
  score: number;
  label: string;
  matchedKeywords: string[];
  missingKeywords: string[];
  summary: string;
  generatedAt: string;
  /** The resume's text changed after this match was generated. */
  isStale: boolean;
}

export interface AtsCheck {
  id: string;
  label: string;
  passed: boolean;
  points: number;
  maxPoints: number;
  /** How to fix the check when it fails. */
  hint: string;
}

/** How readable a resume is to an applicant tracking system, 0-100 with its checklist. */
export interface AtsScore {
  id: string;
  applicationId: string;
  /** Exactly one of the two is set. */
  documentDraftId: string | null;
  documentId: string | null;
  score: number;
  label: string;
  /** False for a scan or an image: nothing could be read, so only the extraction check is listed. */
  readable: boolean;
  checks: AtsCheck[];
  generatedAt: string;
  /** The resume's text changed after this result was scored. */
  isStale: boolean;
}

export interface CompanySource {
  url: string;
  title: string;
  /** ISO 8601. Set for a web search result, null for a page from the company's own site. */
  publishedAt?: string | null;
}

export interface CompanyBriefing {
  id: string;
  applicationId: string;
  content: string;
  /** The sources the briefing cites as [1], [2]…, in that order. Empty when none could be read. */
  sources: CompanySource[];
  generatedAt: string;
}

/** What an application's posting asks for, as the API read it (JEF-593). */
export interface PostingRequirements {
  id: string;
  applicationId: string;
  mustHave: string[];
  niceToHave: string[];
  keywords: string[];
  seniority: string | null;
  generatedAt: string;
  /** The posting was edited after these were read. */
  isStale: boolean;
}

export interface RoleWithoutMetrics {
  workExperienceId: string;
  company: string;
  title: string;
  /** The description as stored, which an answer is appended to. */
  description: string | null;
}

/** What would strengthen a resume for an application, as the API worked it out (JEF-594). */
export interface ResumeGaps {
  /** False when the posting's requirements have not been read yet. */
  requirementsRead: boolean;
  requirementGaps: string[];
  rolesWithoutMetrics: RoleWithoutMetrics[];
}
