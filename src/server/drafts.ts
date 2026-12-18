import type { InstanceDb, TiptapDoc } from "@/core/db";
import { MAX_DRAFTS, createDraft, deleteDraft, getDraft, listDrafts, updateDraft } from "@/core/drafts";
import type { Writer } from "@/core/writers";
import { InvalidDocumentError, normalizeDoc } from "@/editor/schema";
import { TooManyAttemptsError, UNKNOWN_CLIENT } from "./attempts";
import { fieldOf } from "./fields";
import { authenticateWriter } from "./writers";
import { MAX_TITLE_LENGTH } from "./writings";

/**
 * Drafts' boundary: untrusted JSON in, a writer's drafts listed, opened, kept,
 * saved over or thrown away. Every request carries the writer's pen name and
 * key, and a writer only ever reaches their own drafts. A draft may be half
 * done: it can have no headline or no words yet, but what it has is checked
 * as a writing is.
 */

type Failure = { ok: false; status: 400 | 401 | 404 | 409 | 429; error: string };

export type DraftResult = { ok: true; id: number } | Failure;
export type DraftListResult = { ok: true; drafts: { id: number; title: string; updatedAt: number }[] } | Failure;
export type OpenDraftResult = { ok: true; draft: { id: number; title: string; body: TiptapDoc; updatedAt: number } } | Failure;

const NO_SUCH_DRAFT = { ok: false, status: 404, error: "That draft is gone." } as const;

/** {name, key}: the writer's drafts, most recently saved first, without their text. */
export function listWriterDrafts(db: InstanceDb, json: unknown, client: string = UNKNOWN_CLIENT): DraftListResult {
  return asWriter(db, json, client, (writer) => ({
    ok: true,
    drafts: listDrafts(db, writer.id).map(({ id, title, updatedAt }) => ({ id, title, updatedAt: updatedAt.getTime() })),
  }));
}

/** {name, key}: one of the writer's drafts, whole, to pick up in the editor. */
export function openWriterDraft(db: InstanceDb, id: number, json: unknown, client: string = UNKNOWN_CLIENT): OpenDraftResult {
  return asWriter(db, json, client, (writer) => {
    const draft = getDraft(db, writer.id, id);
    if (!draft) return NO_SUCH_DRAFT;
    return { ok: true, draft: { id: draft.id, title: draft.title, body: draft.body, updatedAt: draft.updatedAt.getTime() } };
  });
}

/** {name, key, title, body}: keeps a new draft. */
export function saveNewDraft(db: InstanceDb, json: unknown, client: string = UNKNOWN_CLIENT): DraftResult {
  const content = draftContent(json);
  if (!content.ok) return content;
  return asWriter(db, json, client, (writer) => {
    const draft = createDraft(db, writer.id, content.value);
    if (!draft) return { ok: false, status: 409, error: `You have ${MAX_DRAFTS} drafts. Publish or delete one first.` };
    return { ok: true, id: draft.id };
  });
}

/** {name, key, title, body}: saves over one of the writer's drafts. */
export function saveDraftChanges(db: InstanceDb, id: number, json: unknown, client: string = UNKNOWN_CLIENT): DraftResult {
  const content = draftContent(json);
  if (!content.ok) return content;
  return asWriter(db, json, client, (writer) =>
    updateDraft(db, writer.id, id, content.value) ? { ok: true, id } : NO_SUCH_DRAFT,
  );
}

/** {name, key}: throws one of the writer's drafts away. */
export function removeDraft(db: InstanceDb, id: number, json: unknown, client: string = UNKNOWN_CLIENT): DraftResult {
  return asWriter(db, json, client, (writer) => (deleteDraft(db, writer.id, id) ? { ok: true, id } : NO_SUCH_DRAFT));
}

/** A draft id from a route segment, or null if it cannot be one. */
export function parseDraftId(raw: string): number | null {
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function asWriter<T>(db: InstanceDb, json: unknown, client: string, then: (writer: Writer) => T | Failure): T | Failure {
  try {
    const writer = authenticateWriter(db, fieldOf(json, "name"), fieldOf(json, "key"), client);
    if (!writer) return { ok: false, status: 401, error: "That moniker and credential do not match." };
    return then(writer);
  } catch (error) {
    if (error instanceof TooManyAttemptsError) return { ok: false, status: 429, error: error.message };
    throw error;
  }
}

type Content = { ok: true; value: { title: string; body: TiptapDoc } } | { ok: false; status: 400; error: string };

function draftContent(json: unknown): Content {
  const rawTitle = fieldOf(json, "title");
  const title = typeof rawTitle === "string" ? rawTitle.replace(/\s+/g, " ").trim() : "";
  if (title.length > MAX_TITLE_LENGTH) {
    return { ok: false, status: 400, error: `The headline is too long: keep it under ${MAX_TITLE_LENGTH} characters.` };
  }
  try {
    return { ok: true, value: { title, body: normalizeDoc(fieldOf(json, "body")) } };
  } catch (error) {
    if (error instanceof InvalidDocumentError) {
      return { ok: false, status: 400, error: "The draft could not be read. Try reloading the editor." };
    }
    throw error;
  }
}
