import { afterEach, describe, expect, it, vi } from "vitest";
import { deleteDraft, fetchDrafts, localDraftKey, sendDraft } from "./serverDrafts";

const ana = { name: "Ana", key: "one two three four five six" };
const body = { type: "doc", content: [{ type: "paragraph" }] } as never;

function answer(status: number, json?: unknown) {
  const fetch = vi.fn(async () => new Response(json === undefined ? null : JSON.stringify(json), { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => vi.unstubAllGlobals());

describe("the drafts the editor keeps on the paper", () => {
  it("are sent as JSON with the writer's name and key", async () => {
    const fetch = answer(201, { id: 7 });
    const result = await sendDraft(ana, null, { title: "Bus", body });
    expect(result).toMatchObject({ ok: true, value: { id: 7 } });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/drafts");
    expect(init).toMatchObject({ method: "POST", headers: { "content-type": "application/json" } });
    expect(JSON.parse(init.body as string)).toEqual({ title: "Bus", body, name: "Ana", key: ana.key });
  });

  it("are saved over by id", async () => {
    const fetch = answer(204);
    expect(await sendDraft(ana, 7, { title: "Bus", body })).toMatchObject({ ok: true, value: { id: 7 } });
    expect(fetch.mock.calls[0]).toMatchObject(["/api/drafts/7", { method: "PATCH" }]);
  });

  it("pass on what the paper says went wrong", async () => {
    answer(401, { error: "That moniker and credential do not match." });
    expect(await fetchDrafts(ana)).toEqual({ ok: false, status: 401, error: "That moniker and credential do not match." });
  });

  it("say so when the paper cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("offline"))));
    expect(await sendDraft(ana, 7, { title: "Bus", body })).toMatchObject({ ok: false, status: 0 });
  });

  it("count one already gone as thrown away", async () => {
    answer(404, { error: "That draft is gone." });
    expect(await deleteDraft(ana, 7)).toEqual({ ok: true, value: null });
  });

  it("keep their browser copy apart from new work's", () => {
    expect(localDraftKey(7)).toBe("broadsheet:draft:new:d7");
  });
});
