import { listWriterDrafts } from "@/server/drafts";
import { clientOf, readJson } from "@/server/http";
import { getInstance } from "@/server/instance";

/**
 * POST /api/drafts/mine {name, key} → 200 {drafts: [{id, title, updatedAt}]},
 * most recently saved first. A POST because the key travels in the body.
 * 401 if the name and key do not match; 429 after too many wrong keys.
 */
export async function POST(request: Request) {
  const result = listWriterDrafts(getInstance(), await readJson(request), clientOf(request));
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
  return Response.json({ drafts: result.drafts }, { headers: { "cache-control": "no-store" } });
}
