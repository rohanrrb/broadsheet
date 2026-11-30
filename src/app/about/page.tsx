import type { Metadata } from "next";
import { connection } from "next/server";
import { getInstanceSettings } from "@/core/db";
import { getInstance } from "@/server/instance";
import { PaperNote } from "@/components/PaperNote";

export const metadata: Metadata = { title: "About" };

/** The editor's own account of the paper. */
export default async function AboutPage() {
  // The paper's words live in SQLite: read them per request, not at build time.
  await connection();
  const { name, about } = getInstanceSettings(getInstance());

  return (
    <PaperNote name={name} title="About" markdown={about} />
  );
}
