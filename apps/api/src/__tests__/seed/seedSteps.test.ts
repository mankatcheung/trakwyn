import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { nanoid } from 'nanoid';
import { notInArray } from 'drizzle-orm';
import { createTestDb, type TestDb } from '#src/__tests__/helpers/createTestDb.js';
import {
  user,
  jobApplication,
  offer,
  applicationTag,
  note,
  activityLog,
  contact,
  interviewRound,
  postingRequirements,
  workExperience,
  education,
  skill,
  conversation,
  message,
  notification,
} from '#src/infrastructure/db/schema.js';
import { seedApplications } from '#src/seed/steps/applications.js';
import { postingRequirementsPrompt } from '#src/use-cases/prompts/postingRequirements.js';
import { hashJobDescription } from '#src/use-cases/shared/hashJobDescription.js';
import { seedWorkExperiences } from '#src/seed/steps/workExperiences.js';
import { seedEducations } from '#src/seed/steps/educations.js';
import { seedSkills } from '#src/seed/steps/skills.js';
import { seedConversations } from '#src/seed/steps/conversations.js';
import { seedNotifications } from '#src/seed/steps/notifications.js';

describe('seed steps', () => {
  let db: TestDb;
  let userId: string;
  const now = new Date('2025-06-01T12:00:00.000Z');

  beforeAll(async () => {
    db = await createTestDb();
    userId = nanoid();
    await db.db.insert(user).values({
      id: userId,
      email: 'seed-test@jobfinder.app',
      name: 'Seed Test',
      timezone: 'UTC',
      createdAt: now,
      updatedAt: now,
    });
  });

  afterAll(() => db.cleanup());

  it('seeds job applications with all related rows', async () => {
    await seedApplications(db.db, userId, now);

    const apps = await db.db.select().from(jobApplication);
    expect(apps).toHaveLength(15);

    // The two "Quota Demo" applications (JEF-494) are `applied` and sit at 80% and
    // 100% of the per-application caps, so they add to every total below.
    const byStatus = (status: string) => apps.filter((a) => a.status === status);
    expect(byStatus('draft')).toHaveLength(2);
    expect(byStatus('applied')).toHaveLength(5);
    expect(byStatus('interviewing')).toHaveLength(3);
    expect(byStatus('offered')).toHaveLength(2);
    expect(byStatus('rejected')).toHaveLength(2);
    expect(byStatus('withdrawn')).toHaveLength(1);

    expect((await db.db.select().from(offer)).length).toBe(4 + 8 + 10);
    expect((await db.db.select().from(applicationTag)).length).toBe(36 + 16 + 20);
    expect((await db.db.select().from(note)).length).toBe(24 + 80 + 100);
    expect((await db.db.select().from(contact)).length).toBe(11 + 20 + 25);
    expect((await db.db.select().from(interviewRound)).length).toBe(19 + 12 + 15);
    // One row per note and per interview round. Creating an application logs nothing, as in
    // the app, so there is no status row (JEF-693).
    expect((await db.db.select().from(activityLog)).length).toBe(24 + 80 + 100 + (19 + 12 + 15));

    const appIds = apps.map((a) => a.id);
    const orphanOffers = await db.db
      .select()
      .from(offer)
      .where(notInArray(offer.applicationId, appIds));
    expect(orphanOffers).toHaveLength(0);
  });

  it("saves TechCorp's posting requirements as current, so they are not read again", async () => {
    const [saved, ...others] = await db.db.select().from(postingRequirements);
    expect(others).toHaveLength(0);
    const app = (await db.db.select().from(jobApplication)).find(
      (a) => a.id === saved.applicationId,
    );

    expect(app?.company).toBe('TechCorp');
    expect(saved.postingHash).toBe(hashJobDescription(app?.description ?? ''));
    expect(saved.promptVersion).toBe(postingRequirementsPrompt.version);
  });

  it('dates applications and interviews from `now`, not from the clock (JEF-716)', async () => {
    const day = 86_400_000;
    const techCorp = (await db.db.select().from(jobApplication)).find(
      (a) => a.company === 'TechCorp',
    );
    const rounds = (await db.db.select().from(interviewRound)).filter(
      (r) => r.applicationId === techCorp?.id,
    );

    expect(techCorp?.appliedAt).toEqual(new Date(now.getTime() - 14 * day));
    expect(rounds.find((r) => r.type === 'technical')?.scheduledAt).toEqual(
      new Date(now.getTime() + 3 * day),
    );
  });

  it("gives one application's rows distinct times, so every list has one order (JEF-716)", async () => {
    const techCorp = (await db.db.select().from(jobApplication)).find(
      (a) => a.company === 'TechCorp',
    );
    const ofTechCorp = <T extends { applicationId: string; createdAt: Date }>(rows: T[]) =>
      rows
        .filter((r) => r.applicationId === techCorp?.id)
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    const notes = ofTechCorp(await db.db.select().from(note));
    const people = ofTechCorp(await db.db.select().from(contact));
    const rounds = ofTechCorp(await db.db.select().from(interviewRound));

    for (const rows of [notes, people, rounds]) {
      expect(new Set(rows.map((r) => r.createdAt.getTime())).size).toBe(rows.length);
    }
    // Notes are listed newest first, the other two oldest first.
    expect(notes[notes.length - 1]?.content).toBe('Had a great phone screen with the recruiter.');
    expect(people[0]?.name).toBe('Bob Martinez');
    expect(rounds[0]?.type).toBe('phone');
  });

  it('writes only activity event types the API knows, with the payload the app reads (JEF-693)', async () => {
    const logs = await db.db.select().from(activityLog);

    const known = [
      'status_changed',
      'note_added',
      'note_deleted',
      'document_uploaded',
      'document_deleted',
      'interview_added',
      'field_updated',
    ];
    expect(logs.filter((log) => !known.includes(log.eventType))).toEqual([]);

    const rounds = logs.filter((log) => log.eventType === 'interview_added');
    expect(rounds).toHaveLength(19 + 12 + 15);
    for (const round of rounds) {
      expect(JSON.parse(round.payload)).toEqual(
        expect.objectContaining({ roundId: expect.any(String), type: expect.any(String) }),
      );
    }
  });

  it('creates each application when it was applied to, so the analytics weekly chart has several bars (JEF-530)', async () => {
    const apps = await db.db.select().from(jobApplication);

    const weekMs = 7 * 24 * 60 * 60 * 1000;
    const weeks = new Set(apps.map((a) => Math.floor(a.createdAt.getTime() / weekMs)));
    expect(weeks.size).toBeGreaterThanOrEqual(5);

    for (const a of apps) {
      // A draft has no applied date, so it is created now.
      expect(a.createdAt.getTime()).toBe((a.appliedAt ?? now).getTime());
    }
  });

  it('seeds work experience, education, and skills', async () => {
    await seedWorkExperiences(db.db, userId, now);
    await seedEducations(db.db, userId, now);
    await seedSkills(db.db, userId, now);

    expect((await db.db.select().from(workExperience)).length).toBe(3);
    expect((await db.db.select().from(education)).length).toBe(2);
    expect((await db.db.select().from(skill)).length).toBe(23);
  });

  it('seeds conversations and their messages', async () => {
    await seedConversations(db.db, userId, now);

    const convs = await db.db.select().from(conversation);
    expect(convs).toHaveLength(2);

    const messages = await db.db.select().from(message);
    expect(messages).toHaveLength(6);

    const convIds = convs.map((c) => c.id);
    const orphanMessages = await db.db
      .select()
      .from(message)
      .where(notInArray(message.conversationId, convIds));
    expect(orphanMessages).toHaveLength(0);
  });

  it('seeds notifications', async () => {
    await seedNotifications(db.db, userId, now);

    const notifs = await db.db.select().from(notification);
    expect(notifs).toHaveLength(5);
    expect(new Set(notifs.map((n) => n.type))).toEqual(
      new Set(['interview_reminder', 'follow_up_reminder', 'security_alert']),
    );
  });
});
