import { parseDraftId, removeDraft, saveDraftChanges } from "@/server/drafts";
import { clientOf, readJson } from "@/server/http";
import { getInstance } from "@/server/instance";

const GONE = { error: "That draft is gone." };

/**
 * PATCH /api/drafts/:id {name, key, title, body} → 204. Saves over one of the
 * writer's drafts. 400 if it cannot be read; 401 if the name and key do not
 * match; 404 if it is not theirs; 429 after too many wrong keys.
 */
export async function PATCH(request: Request, ctx: RouteContext<"/api/drafts/[id]">) {
  const id = parseDraftId((await ctx.params).id);
  if (id === null) return Response.json(GONE, { status: 404 });
  const result = saveDraftChanges(getInstance(), id, await readJson(request), clientOf(request));
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
  return new Response(null, { status: 204 });
}

/**
 * DELETE /api/drafts/:id {name, key} → 204. Throws one of the writer's drafts
 * away. 401 if the name and key do not match; 404 if it is not theirs; 429
 * after too many wrong keys.
 */
export async function DELETE(request: Request, ctx: RouteContext<"/api/drafts/[id]">) {
  const id = parseDraftId((await ctx.params).id);
  if (id === null) return Response.json(GONE, { status: 404 });
  const result = removeDraft(getInstance(), id, await readJson(request), clientOf(request));
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
  return new Response(null, { status: 204 });
}
