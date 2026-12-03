import { nanoid } from 'nanoid';
import { eq } from 'drizzle-orm';
import type { DrizzleDb } from '../../infrastructure/db/client.js';
import {
  jobApplication,
  user,
  applicationTag,
  note,
  activityLog,
  contact,
  interviewRound,
  offer,
  postingRequirements,
} from '../../infrastructure/db/schema.js';
import { AI_PROMPT_INPUT } from '../../use-cases/constants.js';
import { postingRequirementsPrompt } from '../../use-cases/prompts/postingRequirements.js';
import { hashJobDescription } from '../../use-cases/shared/hashJobDescription.js';
import { SEED_PROFILES, type SeedProfile } from '../profile.js';
import { buildApplications } from '../data/applications/index.js';
import { fromAnchorOrNull } from '../clock.js';

export async function seedApplications(
  db: DrizzleDb,
  userId: string,
  now: Date,
  { includeQuotaDemo }: Pick<SeedProfile, 'includeQuotaDemo'> = SEED_PROFILES.default,
): Promise<void> {
  const applications = buildApplications(includeQuotaDemo);
  for (const [index, app] of applications.entries()) {
    // Not random: lists sort ties on `id`, and rows seeded in one instant tie,
    // so random ids would reorder them on every seed and change the guides'
    // screenshots (JEF-532). The demo user is deleted first, so none collide.
    const appId = `demo-app-${String(index).padStart(2, '0')}`;

    const appliedAt = fromAnchorOrNull(app.appliedAt, now);

    await db.insert(jobApplication).values({
      id: appId,
      userId,
      company: app.company,
      role: app.role,
      status: app.status,
      jobUrl: app.jobUrl,
      location: app.location,
      salaryRange: app.salaryRange,
      description: app.description,
      appliedAt,
      starred: app.starred,
      source: app.source,
      // An application is created when it is applied to, so analytics'
      // "Applications per week" spreads over the weeks instead of one bar.
      createdAt: appliedAt ?? now,
      updatedAt: now,
    });

    for (const offerEntry of app.offers ?? []) {
      await db.insert(offer).values({
        id: nanoid(),
        applicationId: appId,
        baseSalary: offerEntry.baseSalary,
        bonus: offerEntry.bonus,
        equity: offerEntry.equity,
        benefits: offerEntry.benefits,
        costOfLivingAdjustment: offerEntry.costOfLivingAdjustment,
        currency: offerEntry.currency,
        period: offerEntry.period,
        notes: offerEntry.notes,
        createdAt: now,
        updatedAt: now,
      });
    }

    // Saved as the extract use case saves it, so it counts as current and no
    // model is asked again. That also keeps a guide that generates a resume
    // from adding it to this application for the guides that run after it.
    if (app.postingRequirements && app.description) {
      const { mustHave, niceToHave, keywords, seniority } = app.postingRequirements;
      const posting = app.description.slice(0, AI_PROMPT_INPUT.POSTING_REQUIREMENTS_MAX_CHARS);
      await db.insert(postingRequirements).values({
        id: nanoid(),
        applicationId: appId,
        mustHave: JSON.stringify(mustHave),
        niceToHave: JSON.stringify(niceToHave),
        keywords: JSON.stringify(keywords),
        seniority,
        postingHash: hashJobDescription(posting),
        promptVersion: postingRequirementsPrompt.version,
        generatedAt: now,
      });
    }

    // Tags
    for (const tagName of app.tags) {
      await db.insert(applicationTag).values({
        id: nanoid(),
        applicationId: appId,
        name: tagName,
      });
    }

    // Rows of one list get their own millisecond: on one shared instant their
    // order is the database's choice and changes from seed to seed.
    const later = (ms: number) => new Date(now.getTime() + ms);

    // Notes, listed newest first: the first one written here is the newest.
    for (const [position, noteEntry] of app.notes.entries()) {
      const writtenAt = later(app.notes.length - 1 - position);
      await db.insert(note).values({
        id: nanoid(),
        applicationId: appId,
        content: noteEntry.content,
        createdAt: writtenAt,
        updatedAt: writtenAt,
      });

      await db.insert(activityLog).values({
        id: nanoid(),
        applicationId: appId,
        actorId: userId,
        eventType: 'note_added',
        payload: JSON.stringify({ note: noteEntry.content.substring(0, 100) }),
        createdAt: writtenAt,
      });
    }

    // Contacts
    for (const [position, contactEntry] of app.contacts.entries()) {
      await db.insert(contact).values({
        id: nanoid(),
        applicationId: appId,
        name: contactEntry.name,
        role: contactEntry.role,
        email: contactEntry.email,
        createdAt: later(position),
        updatedAt: now,
      });
    }

    // Interview rounds
    for (const [position, round] of app.interviewRounds.entries()) {
      const roundId = nanoid();
      await db.insert(interviewRound).values({
        id: roundId,
        applicationId: appId,
        type: round.type,
        scheduledAt: fromAnchorOrNull(round.scheduledAt, now),
        completedAt: fromAnchorOrNull(round.completedAt, now),
        interviewerName: round.interviewerName,
        outcome: round.outcome,
        createdAt: later(position),
        updatedAt: now,
      });

      await db.insert(activityLog).values({
        id: nanoid(),
        applicationId: appId,
        actorId: userId,
        eventType: 'interview_added',
        payload: JSON.stringify({ roundId, type: round.type }),
        createdAt: now,
      });
    }

    // No status row: creating an application logs nothing, as in the app. A `status_changed`
    // row stamped `now` would also count in the response-time analytics as an application that
    // sat in draft since it was applied to (JEF-693).

    console.log(`  Created application: ${app.company} — ${app.role} (${app.status})`);
  }

  await db
    .update(user)
    .set({ applicationCount: applications.length, updatedAt: now })
    .where(eq(user.id, userId));
}
