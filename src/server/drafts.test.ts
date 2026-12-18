import { beforeEach, describe, expect, it } from "vitest";
import { openInstance, type InstanceDb } from "@/core/db";
import { MAX_DRAFTS, createDraft, getDraft, listDrafts, updateDraft } from "@/core/drafts";
import { findWriter } from "@/core/writers";
import { forgetAttempts } from "./attempts";
import { listWriterDrafts, openWriterDraft, removeDraft, saveDraftChanges, saveNewDraft } from "./drafts";
import { registerWriter } from "./writers";

const body = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
type Pen = { name: string; key: string; id: number };
let db: InstanceDb;
let ana: Pen;
let ben: Pen;
beforeEach(() => {
  forgetAttempts();
  db = openInstance(":memory:");
  ana = register("Ana");
  ben = register("Ben");
});

function register(name: string): Pen {
  const result = registerWriter(db, { name });
  if (!result.ok) throw new Error(result.error);
  return { name, key: result.key, id: findWriter(db, name)!.id };
}

const as = (pen: Pen) => ({ name: pen.name, key: pen.key });

function save(content: object, pen: Pen = ana): number {
  const result = saveNewDraft(db, { ...as(pen), ...content });
  if (!result.ok) throw new Error(result.error);
  return result.id;
}

describe("saveNewDraft", () => {
  it("keeps a half-done piece, with no headline or no words yet", () => {
    const id = save({ title: "  Bus   Lanes ", body: body("They") });
    expect(getDraft(db, ana.id, id)).toMatchObject({ title: "Bus Lanes", body: body("They") });
    expect(save({ title: "", body: { type: "doc", content: [{ type: "paragraph" }] } })).toBeGreaterThan(id);
  });

  it("refuses a moniker without its credential", () => {
    expect(saveNewDraft(db, { name: "Ana", key: "not-it", title: "x", body: body("x") })).toMatchObject({ ok: false, status: 401 });
    expect(saveNewDraft(db, { title: "x", body: body("x") })).toMatchObject({ ok: false, status: 401 });
    expect(listDrafts(db, ana.id)).toEqual([]);
  });

  it("refuses a body it cannot read", () => {
    expect(saveNewDraft(db, { ...as(ana), title: "x", body: { type: "doc", content: [{ type: "codeBlock" }] } })).toMatchObject({ status: 400 });
    expect(saveNewDraft(db, { ...as(ana), title: "x".repeat(201), body: body("x") })).toMatchObject({ status: 400 });
  });

  it("stops at the most drafts a writer may keep", () => {
    for (let i = 0; i < MAX_DRAFTS; i++) createDraft(db, ana.id, { title: `d${i}`, body: body("x") as never });
    expect(saveNewDraft(db, { ...as(ana), title: "one more", body: body("x") })).toMatchObject({ ok: false, status: 409 });
    expect(saveNewDraft(db, { ...as(ben), title: "Ben's", body: body("x") }).ok).toBe(true);
  });

  it("counts wrong credentials, as signing in does", () => {
    let last;
    for (let i = 0; i < 11; i++) last = saveNewDraft(db, { name: "Ana", key: `wrong ${i}`, title: "x", body: body("x") }, "1.2.3.4");
    expect(last).toMatchObject({ ok: false, status: 429 });
  });
});

describe("a writer's drafts", () => {
  it("are theirs alone to list, open, change or throw away", () => {
    const id = save({ title: "Mine", body: body("x") });
    expect(listWriterDrafts(db, as(ben))).toEqual({ ok: true, drafts: [] });
    expect(openWriterDraft(db, id, as(ben))).toMatchObject({ status: 404 });
    expect(saveDraftChanges(db, id, { ...as(ben), title: "Taken", body: body("y") })).toMatchObject({ status: 404 });
    expect(removeDraft(db, id, as(ben))).toMatchObject({ status: 404 });
    expect(openWriterDraft(db, id, { name: "Ana", key: "not-it" })).toMatchObject({ status: 401 });
    expect(getDraft(db, ana.id, id)?.title).toBe("Mine");
  });

  it("open whole, for the editor", () => {
    const id = save({ title: "Mine", body: body("every word") });
    expect(openWriterDraft(db, id, as(ana))).toMatchObject({ ok: true, draft: { id, title: "Mine", body: body("every word") } });
  });

  it("are listed without their text, most recently saved first", () => {
    const content = { title: "x", body: body("x") as never };
    const first = createDraft(db, ana.id, { ...content, title: "First" }, new Date("2026-05-01"))!;
    createDraft(db, ana.id, { ...content, title: "Second" }, new Date("2026-05-02"));
    updateDraft(db, ana.id, first.id, { ...content, title: "First, again" }, new Date("2026-05-03"));
    const listed = listWriterDrafts(db, as(ana));
    expect(listed.ok && listed.drafts).toEqual([
      { id: first.id, title: "First, again", updatedAt: new Date("2026-05-03").getTime() },
      { id: first.id + 1, title: "Second", updatedAt: new Date("2026-05-02").getTime() },
    ]);
  });

  it("are saved over", () => {
    const id = save({ title: "First", body: body("x") });
    expect(saveDraftChanges(db, id, { ...as(ana), title: "First, again", body: body("y") })).toEqual({ ok: true, id });
    expect(getDraft(db, ana.id, id)).toMatchObject({ title: "First, again", body: body("y") });
  });

  it("can be thrown away", () => {
    const id = save({ title: "Gone", body: body("x") });
    expect(removeDraft(db, id, as(ana))).toEqual({ ok: true, id });
    expect(removeDraft(db, id, as(ana))).toMatchObject({ status: 404 });
  });
});
