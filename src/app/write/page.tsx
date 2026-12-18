import type { Metadata } from "next";
import { connection } from "next/server";
import { getInstanceSettings } from "@/core/db";
import { parseDraftId } from "@/server/drafts";
import { getInstance } from "@/server/instance";
import { OpenDraftEditor } from "@/components/editor/OpenDraftEditor";
import { WritingEditor } from "@/components/editor/WritingEditor";

export const metadata: Metadata = { title: "Write" };

/** A new piece, or, with `?draft=<id>`, one of the writer's drafts picked up where it was left. */
export default async function WritePage(props: PageProps<"/write">) {
  // The instance name lives in SQLite: read it per request, not at build time.
  await connection();
  const { name } = getInstanceSettings(getInstance());
  const rawDraft = (await props.searchParams).draft;
  const draftId = typeof rawDraft === "string" ? parseDraftId(rawDraft) : null;
  if (draftId === null) return <WritingEditor instanceName={name} target={{ kind: "new" }} />;
  // A different draft is a different page of work: start the editor afresh for it.
  return <OpenDraftEditor key={draftId} instanceName={name} draftId={draftId} />;
}
