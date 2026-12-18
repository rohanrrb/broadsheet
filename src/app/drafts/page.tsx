import type { Metadata } from "next";
import { connection } from "next/server";
import { getInstanceSettings } from "@/core/db";
import { getInstance } from "@/server/instance";
import { DraftList } from "@/components/DraftList";
import { RunningHead, WriteLink } from "@/components/RunningHead";
import note from "@/components/PaperNote.module.css";

export const metadata: Metadata = { title: "Drafts" };

/** The writer's unpublished pieces, newest first, each to pick up or throw away. */
export default async function DraftsPage() {
  await connection();
  return (
    <main className="paper">
      <RunningHead name={getInstanceSettings(getInstance()).name} end={<WriteLink />} />
      <article className={note.note}>
        <h1 className={note.title}>Drafts</h1>
        <DraftList />
      </article>
    </main>
  );
}
