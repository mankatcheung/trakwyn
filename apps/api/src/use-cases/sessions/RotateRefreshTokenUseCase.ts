import { UnauthorizedError } from '#src/use-cases/errors/DomainError.js';
import type { ISessionRepository } from '#src/use-cases/ports/ISessionRepository.js';
import type { ILogger } from '#src/use-cases/ports/ILogger.js';
import type { Session } from '#src/domain/session/Session.js';
import { SESSION } from '#src/use-cases/constants.js';

interface Deps {
  sessionRepository: ISessionRepository;
  generateId: () => string;
  logger: ILogger;
}

export interface RotateRefreshTokenInput {
  sessionId: string;
  /** The `jti` presented on the refresh token, or null for a pre-rotation-tracking legacy token. */
  presentedTokenId: string | null;
}

export interface RotateRefreshTokenResult {
  session: Session;
  newTokenId: string;
}

function unauthorized(): never {
  throw new UnauthorizedError('Session revoked or expired');
}

/** The conditional rotate found the current token id already changed by a concurrent refresh. */
const LOST_RACE = Symbol('lost-race');

export class RotateRefreshTokenUseCase {
  constructor(private readonly deps: Deps) {}

  async execute(input: RotateRefreshTokenInput): Promise<RotateRefreshTokenResult> {
    const first = await this.decide(input, { isRetry: false });
    if (first !== LOST_RACE) return first;

    // Another refresh rotated this token between our read and our write
    // (JEF-700). Re-read once: the presented token is now the previous one,
    // inside the grace window, so this lands on the re-issue path and both
    // callers end up with the same current id.
    const second = await this.decide(input, { isRetry: true });
    if (second !== LOST_RACE) return second;

    // Lost twice in a row. Refuse rather than loop; the token was current a
    // moment ago, so this is not treated as reuse.
    this.deps.logger.warn(
      `Refresh token rotation lost a race twice for session ${input.sessionId}`,
    );
    unauthorized();
  }

  private async decide(
    input: RotateRefreshTokenInput,
    { isRetry }: { isRetry: boolean },
  ): Promise<RotateRefreshTokenResult | typeof LOST_RACE> {
    const session = await this.deps.sessionRepository.findById(input.sessionId);
    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      unauthorized();
    }

    // The sliding window below never ends on its own; this does.
    const absoluteExpiryMs = session.createdAt.getTime() + SESSION.ABSOLUTE_TTL_MS;
    if (absoluteExpiryMs <= Date.now()) {
      unauthorized();
    }

    const expiresAt = new Date(Math.min(Date.now() + SESSION.TTL_MS, absoluteExpiryMs));

    // Exact match on the current token — normal rotation.
    if (
      session.currentRefreshTokenId !== null &&
      input.presentedTokenId === session.currentRefreshTokenId
    ) {
      return this.rotate(session, session.currentRefreshTokenId, expiresAt);
    }

    // Matches the just-superseded token within the grace window — a benign
    // concurrent-refresh race (e.g. two tabs). Re-issue tokens bound to the
    // still-current id rather than rotating again, so both tabs converge.
    if (
      session.currentRefreshTokenId !== null &&
      session.previousRefreshTokenId !== null &&
      session.previousRotatedAt !== null &&
      input.presentedTokenId === session.previousRefreshTokenId &&
      Date.now() - session.previousRotatedAt.getTime() < SESSION.ROTATION_GRACE_MS
    ) {
      await this.deps.sessionRepository.touch(session.id, expiresAt);
      return {
        session: { ...session, expiresAt },
        newTokenId: session.currentRefreshTokenId,
      };
    }

    // Session predates rotation tracking — adopt whatever is presented as
    // the new baseline instead of forcing every existing session to log out.
    if (session.currentRefreshTokenId === null) {
      return this.rotate(session, input.presentedTokenId, expiresAt);
    }

    // On the re-read after a lost race the presented token was current a
    // moment ago, so an unresolvable state there is a lost race again, not
    // evidence of theft.
    if (isRetry) return LOST_RACE;

    // Anything else is a stale or unknown token id — the refresh token has
    // already been superseded and is being reused, the classic signal that
    // it was stolen. Kill the whole session rather than just rejecting.
    await this.deps.sessionRepository.revoke(session.id);
    // The ids go in the message, not in a context object: what the logger
    // accepts alongside a message is an error, and it is reduced to an
    // allow-list of error fields before it is written (JEF-348), so a bag of
    // extra properties would not have survived anyway.
    this.deps.logger.error(
      `Refresh token reuse detected for session ${session.id} (user ${session.userId})`,
    );
    unauthorized();
  }

  /**
   * Conditional on the current token id the session was read with. A null
   * `supersededTokenId` (legacy token with no jti) gets a generated placeholder.
   */
  private async rotate(
    session: Session,
    supersededTokenId: string | null,
    expiresAt: Date,
  ): Promise<RotateRefreshTokenResult | typeof LOST_RACE> {
    const newTokenId = this.deps.generateId();
    const previousRefreshTokenId = supersededTokenId ?? this.deps.generateId();
    const previousRotatedAt = new Date();
    const rotated = await this.deps.sessionRepository.rotateRefreshToken(session.id, {
      expectedCurrentRefreshTokenId: session.currentRefreshTokenId,
      currentRefreshTokenId: newTokenId,
      previousRefreshTokenId,
      previousRotatedAt,
      expiresAt,
    });
    if (!rotated) return LOST_RACE;
    return {
      session: {
        ...session,
        currentRefreshTokenId: newTokenId,
        previousRefreshTokenId,
        previousRotatedAt,
        expiresAt,
      },
      newTokenId,
    };
  }
}
