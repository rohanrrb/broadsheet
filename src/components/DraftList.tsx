"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { browserStorage, clearDraft } from "@/editor/draft";
import { deleteDraft, fetchDrafts, localDraftKey, type DraftSummary } from "./editor/serverDrafts";
import { useIdentity } from "./editor/useIdentity";
import styles from "./DraftList.module.css";

type Loaded = { drafts: DraftSummary[] } | { error: string };

/**
 * The writer's drafts as a plain list: the headline to open it, when it was
 * saved, and a way to throw it away. The key that lists them lives in this
 * browser, so they are fetched here.
 */
export function DraftList() {
  const identity = useIdentity();
  const awake = useSyncExternalStore(never, () => true, () => false);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!identity) return;
    let live = true;
    void fetchDrafts(identity).then((result) => {
      if (live) setLoaded(result.ok ? { drafts: result.value } : { error: result.error });
    });
    return () => {
      live = false;
    };
  }, [identity]);

  if (!awake) return null;
  if (!identity) {
    return (
      <p>
        <Link href="/me?then=/drafts">Sign in</Link>
      </p>
    );
  }
  if (!loaded) return null;
  if ("error" in loaded) {
    return (
      <p className={styles.error} role="alert">
        {loaded.error}
      </p>
    );
  }

  const remove = async (draft: DraftSummary) => {
    if (!window.confirm(`Delete “${draft.title || "Untitled draft"}”?`)) return;
    const result = await deleteDraft(identity, draft.id);
    if (!result.ok) return setError(result.error);
    clearDraft(browserStorage(), localDraftKey(draft.id));
    setError(null);
    setLoaded({ drafts: loaded.drafts.filter((d) => d.id !== draft.id) });
  };

  if (loaded.drafts.length === 0) return <p>No drafts.</p>;
  return (
    <>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <ul className={styles.list}>
        {loaded.drafts.map((draft) => (
          <li key={draft.id} className={styles.item}>
            <Link href={`/write?draft=${draft.id}`} className={styles.title}>
              {draft.title || "Untitled draft"}
            </Link>
            <span className={styles.meta}>
              <time dateTime={new Date(draft.updatedAt).toISOString()}>{saved(draft.updatedAt)}</time>
              <button type="button" className={styles.delete} onClick={() => void remove(draft)}>
                Delete
              </button>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

const never = () => () => {};

function saved(ms: number): string {
  return new Date(ms).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
