import { asClass, asValue, Lifetime, type NameAndRegistrationPair } from 'awilix';

import { AuthResolver } from '#src/interface-adapters/resolvers/AuthResolver.js';
import { ApplicationResolver } from '#src/interface-adapters/resolvers/ApplicationResolver.js';
import { NoteResolver } from '#src/interface-adapters/resolvers/NoteResolver.js';
import { DocumentResolver } from '#src/interface-adapters/resolvers/DocumentResolver.js';
import { DocumentDraftResolver } from '#src/interface-adapters/resolvers/DocumentDraftResolver.js';
import { DraftHistoryResolver } from '#src/interface-adapters/resolvers/DraftHistoryResolver.js';
import { CompanyBriefingResolver } from '#src/interface-adapters/resolvers/CompanyBriefingResolver.js';
import { UserResolver } from '#src/interface-adapters/resolvers/UserResolver.js';
import { AdminResolver } from '#src/interface-adapters/resolvers/AdminResolver.js';
import { AccountDeletionResolver } from '#src/interface-adapters/resolvers/AccountDeletionResolver.js';
import { InterviewRoundResolver } from '#src/interface-adapters/resolvers/InterviewRoundResolver.js';
import { InterviewQuestionResolver } from '#src/interface-adapters/resolvers/InterviewQuestionResolver.js';
import { MockInterviewQuestionResolver } from '#src/interface-adapters/resolvers/MockInterviewQuestionResolver.js';
import { ActivityLogResolver } from '#src/interface-adapters/resolvers/ActivityLogResolver.js';
import { ContactResolver } from '#src/interface-adapters/resolvers/ContactResolver.js';
import { LoginEventResolver } from '#src/interface-adapters/resolvers/LoginEventResolver.js';
import { SecurityActivityResolver } from '#src/interface-adapters/resolvers/SecurityActivityResolver.js';
import { ApiTokenResolver } from '#src/interface-adapters/resolvers/ApiTokenResolver.js';
import { McpOAuthGrantResolver } from '#src/interface-adapters/resolvers/McpOAuthGrantResolver.js';
import { ShareLinkResolver } from '#src/interface-adapters/resolvers/ShareLinkResolver.js';
import { NotificationResolver } from '#src/interface-adapters/resolvers/NotificationResolver.js';
import { CookieConsentResolver } from '#src/interface-adapters/resolvers/CookieConsentResolver.js';
import { SessionResolver } from '#src/interface-adapters/resolvers/SessionResolver.js';
import { OAuthResolver } from '#src/interface-adapters/resolvers/OAuthResolver.js';
import { WorkExperienceResolver } from '#src/interface-adapters/resolvers/WorkExperienceResolver.js';
import { EducationResolver } from '#src/interface-adapters/resolvers/EducationResolver.js';
import { CertificationResolver } from '#src/interface-adapters/resolvers/CertificationResolver.js';
import { ProjectResolver } from '#src/interface-adapters/resolvers/ProjectResolver.js';
import { AwardResolver } from '#src/interface-adapters/resolvers/AwardResolver.js';
import { LanguageResolver } from '#src/interface-adapters/resolvers/LanguageResolver.js';
import { SkillResolver } from '#src/interface-adapters/resolvers/SkillResolver.js';
import { OfferResolver } from '#src/interface-adapters/resolvers/OfferResolver.js';
import { ChatWriteTools } from '#src/interface-adapters/llm/ChatWriteTools.js';
import { RATE_LIMIT } from '#src/http/constants.js';
import { McpController } from '#src/interface-adapters/mcp/McpController.js';

import type { Cradle } from './types.js';

export const resolvers = {
  authResolver: asClass(AuthResolver, { lifetime: Lifetime.SINGLETON }),
  applicationResolver: asClass(ApplicationResolver, { lifetime: Lifetime.SINGLETON }),
  noteResolver: asClass(NoteResolver, { lifetime: Lifetime.SINGLETON }),
  documentResolver: asClass(DocumentResolver, { lifetime: Lifetime.SINGLETON }),
  companyBriefingResolver: asClass(CompanyBriefingResolver, { lifetime: Lifetime.SINGLETON }),
  documentDraftResolver: asClass(DocumentDraftResolver, { lifetime: Lifetime.SINGLETON }),
  draftHistoryResolver: asClass(DraftHistoryResolver, { lifetime: Lifetime.SINGLETON }),
  userResolver: asClass(UserResolver, { lifetime: Lifetime.SINGLETON }),
  adminResolver: asClass(AdminResolver, { lifetime: Lifetime.SINGLETON }),
  accountDeletionResolver: asClass(AccountDeletionResolver, { lifetime: Lifetime.SINGLETON }),
  interviewRoundResolver: asClass(InterviewRoundResolver, { lifetime: Lifetime.SINGLETON }),
  interviewQuestionResolver: asClass(InterviewQuestionResolver, { lifetime: Lifetime.SINGLETON }),
  mockInterviewQuestionResolver: asClass(MockInterviewQuestionResolver, {
    lifetime: Lifetime.SINGLETON,
  }),
  activityLogResolver: asClass(ActivityLogResolver, { lifetime: Lifetime.SINGLETON }),
  contactResolver: asClass(ContactResolver, { lifetime: Lifetime.SINGLETON }),
  loginEventResolver: asClass(LoginEventResolver, { lifetime: Lifetime.SINGLETON }),
  securityActivityResolver: asClass(SecurityActivityResolver, { lifetime: Lifetime.SINGLETON }),
  apiTokenResolver: asClass(ApiTokenResolver, { lifetime: Lifetime.SINGLETON }),
  mcpOAuthGrantResolver: asClass(McpOAuthGrantResolver, { lifetime: Lifetime.SINGLETON }),
  shareLinkResolver: asClass(ShareLinkResolver, { lifetime: Lifetime.SINGLETON }),
  notificationResolver: asClass(NotificationResolver, { lifetime: Lifetime.SINGLETON }),
  cookieConsentResolver: asClass(CookieConsentResolver, { lifetime: Lifetime.SINGLETON }),
  sessionResolver: asClass(SessionResolver, { lifetime: Lifetime.SINGLETON }),
  oauthResolver: asClass(OAuthResolver, { lifetime: Lifetime.SINGLETON }),
  workExperienceResolver: asClass(WorkExperienceResolver, { lifetime: Lifetime.SINGLETON }),
  educationResolver: asClass(EducationResolver, { lifetime: Lifetime.SINGLETON }),
  skillResolver: asClass(SkillResolver, { lifetime: Lifetime.SINGLETON }),
  certificationResolver: asClass(CertificationResolver, { lifetime: Lifetime.SINGLETON }),
  projectResolver: asClass(ProjectResolver, { lifetime: Lifetime.SINGLETON }),
  awardResolver: asClass(AwardResolver, { lifetime: Lifetime.SINGLETON }),
  languageResolver: asClass(LanguageResolver, { lifetime: Lifetime.SINGLETON }),
  offerResolver: asClass(OfferResolver, { lifetime: Lifetime.SINGLETON }),
  mcpController: asClass(McpController, { lifetime: Lifetime.SINGLETON }),
  // The chat assistant's write tools (JEF-469): the same handlers as MCP,
  // reached through a proposal the user confirms. An adapter, not a use case,
  // so it is registered here with the other adapters.
  chatWriteTools: asClass(ChatWriteTools, { lifetime: Lifetime.SINGLETON }),
  // The longest a tripped `tools/call` limit can last, for the controller's
  // `retryAfterSeconds` hint: it cannot import `http/constants`, and the
  // limiter does not report what is left of its window (JEF-465).
  mcpToolCallRetryAfterS: asValue(
    Math.ceil(
      Math.max(RATE_LIMIT.MCP_TOOL_CALL_READ.WINDOW_MS, RATE_LIMIT.MCP_TOOL_CALL_WRITE.WINDOW_MS) /
        1000,
    ),
  ),
} satisfies NameAndRegistrationPair<Cradle>;
