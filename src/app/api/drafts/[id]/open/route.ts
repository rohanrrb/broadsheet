import { openWriterDraft, parseDraftId } from "@/server/drafts";
import { clientOf, readJson } from "@/server/http";
import { getInstance } from "@/server/instance";

/**
 * POST /api/drafts/:id/open {name, key} → 200 {id, title, body, updatedAt}.
 * A POST because the key travels in the body. 401 if the name and key do not
 * match; 404 if it is not theirs or not there; 429 after too many wrong keys.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/drafts/[id]/open">) {
  const id = parseDraftId((await ctx.params).id);
  if (id === null) return Response.json({ error: "That draft is gone." }, { status: 404 });
  const result = openWriterDraft(getInstance(), id, await readJson(request), clientOf(request));
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
  return Response.json(result.draft, { headers: { "cache-control": "no-store" } });
}
