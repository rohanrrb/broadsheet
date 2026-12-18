import { saveNewDraft } from "@/server/drafts";
import { clientOf, readJson } from "@/server/http";
import { getInstance } from "@/server/instance";

/**
 * POST /api/drafts {name, key, title, body} → 201 {id}. Keeps a new draft.
 * 400 if it cannot be read; 401 if the name and key do not match; 409 at the
 * most drafts a writer keeps; 429 after too many wrong keys.
 */
export async function POST(request: Request) {
  const result = saveNewDraft(getInstance(), await readJson(request), clientOf(request));
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
  return Response.json({ id: result.id }, { status: 201 });
}
