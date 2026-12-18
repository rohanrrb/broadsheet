import { and, desc, eq } from "drizzle-orm";
import type { InstanceDb } from "../db/instance";
import { drafts, type TiptapDoc } from "../db/schema";

export type Draft = typeof drafts.$inferSelect;

/** The most drafts one writer keeps; past it, saving a new one is refused. */
export const MAX_DRAFTS = 100;

/** A writer's drafts, most recently touched first. */
export function listDrafts(db: InstanceDb, writerId: number): Draft[] {
  return db
    .select()
    .from(drafts)
    .where(eq(drafts.writerId, writerId))
    .orderBy(desc(drafts.updatedAt), desc(drafts.id))
    .all();
}

/** One of this writer's drafts; another writer's is not there for them. */
export function getDraft(db: InstanceDb, writerId: number, id: number): Draft | undefined {
  return db.select().from(drafts).where(ownDraft(writerId, id)).get();
}

/** Keeps a new draft, or returns null once the writer has MAX_DRAFTS. */
export function createDraft(
  db: InstanceDb,
  writerId: number,
  content: { title: string; body: TiptapDoc },
  now: Date = new Date(),
): Draft | null {
  return db.transaction((tx) => {
    const count = tx.select({ id: drafts.id }).from(drafts).where(eq(drafts.writerId, writerId)).all().length;
    if (count >= MAX_DRAFTS) return null;
    return tx
      .insert(drafts)
      .values({ writerId, ...content, createdAt: now, updatedAt: now })
      .returning()
      .get();
  });
}

/** Saves over one of the writer's drafts; undefined if it is not theirs or is gone. */
export function updateDraft(
  db: InstanceDb,
  writerId: number,
  id: number,
  content: { title: string; body: TiptapDoc },
  now: Date = new Date(),
): Draft | undefined {
  return db.update(drafts).set({ ...content, updatedAt: now }).where(ownDraft(writerId, id)).returning().get();
}

/** Throws one of the writer's drafts away; false if it was not theirs or already gone. */
export function deleteDraft(db: InstanceDb, writerId: number, id: number): boolean {
  return db.delete(drafts).where(ownDraft(writerId, id)).run().changes === 1;
}

function ownDraft(writerId: number, id: number) {
  return and(eq(drafts.id, id), eq(drafts.writerId, writerId));
}
