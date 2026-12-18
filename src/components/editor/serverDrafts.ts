import type { TiptapDoc } from "@/core/db";
import { draftKey } from "@/editor/draft";
import type { Identity } from "@/editor/identity";

/** A draft kept on the paper, as the list shows it. */
export interface DraftSummary {
  id: number;
  title: string;
  /** When it was last saved, in milliseconds. */
  updatedAt: number;
}

/** A draft kept on the paper, whole, to pick up in the editor. */
export interface OpenedDraft extends DraftSummary {
  body: TiptapDoc;
}

export type DraftCall<T> = { ok: true; value: T } | { ok: false; status: number; error: string };

/** The writer's drafts, most recently saved first. */
export function fetchDrafts(identity: Identity): Promise<DraftCall<DraftSummary[]>> {
  return call("/api/drafts/mine", "POST", identity, {}, (data) => (data as { drafts: DraftSummary[] }).drafts);
}

/** One of the writer's drafts, whole. */
export function openDraft(identity: Identity, id: number): Promise<DraftCall<OpenedDraft>> {
  return call(`/api/drafts/${id}/open`, "POST", identity, {}, (data) => data as OpenedDraft);
}

/** Keeps a new draft, or saves over draft `id`: the draft's id either way, and when it was saved. */
export function sendDraft(
  identity: Identity,
  id: number | null,
  content: { title: string; body: TiptapDoc },
): Promise<DraftCall<{ id: number; savedAt: number }>> {
  return id === null
    ? call("/api/drafts", "POST", identity, content, (data) => ({ id: (data as { id: number }).id, savedAt: Date.now() }))
    : call(`/api/drafts/${id}`, "PATCH", identity, content, () => ({ id, savedAt: Date.now() }));
}

/** Throws a draft away; one that is already gone counts as thrown away. */
export async function deleteDraft(identity: Identity, id: number): Promise<DraftCall<null>> {
  const result = await call(`/api/drafts/${id}`, "DELETE", identity, {}, () => null);
  return !result.ok && result.status === 404 ? { ok: true, value: null } : result;
}

async function call<T>(
  url: string,
  method: string,
  identity: Identity,
  payload: object,
  read: (data: unknown) => T,
): Promise<DraftCall<T>> {
  try {
    const response = await fetch(url, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...payload, name: identity.name, key: identity.key }),
    });
    const data: unknown = response.status === 204 ? {} : await response.json().catch(() => ({}));
    if (response.ok) return { ok: true, value: read(data) };
    const error = (data as { error?: unknown }).error;
    return { ok: false, status: response.status, error: typeof error === "string" ? error : "Something went wrong. Try again." };
  } catch {
    return { ok: false, status: 0, error: "Couldn't reach the paper. Try again." };
  }
}

/** Where the browser keeps its own copy of draft `id`, beside the slots for new work and edits. */
export function localDraftKey(id: number): string {
  return `${draftKey(null)}:d${id}`;
}
