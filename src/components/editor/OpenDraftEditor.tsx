"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { openDraft, type OpenedDraft } from "./serverDrafts";
import { useIdentity } from "./useIdentity";
import { WritingEditor } from "./WritingEditor";

type Opened = { id: number; draft: OpenedDraft } | { id: number; error: string };

/**
 * The editor for one of the writer's drafts on the paper. The key that opens
 * it lives in this browser, so the draft is fetched here, and the editor is
 * set with it once it arrives.
 */
export function OpenDraftEditor({ instanceName, draftId }: { instanceName: string; draftId: number }) {
  const identity = useIdentity();
  const awake = useSyncExternalStore(never, () => true, () => false);
  const [opened, setOpened] = useState<Opened | null>(null);

  useEffect(() => {
    if (!identity) return;
    let live = true;
    void openDraft(identity, draftId).then((result) => {
      if (live) setOpened(result.ok ? { id: draftId, draft: result.value } : { id: draftId, error: result.error });
    });
    return () => {
      live = false;
    };
  }, [identity, draftId]);

  // Who the browser remembers is not known until the page wakes there.
  if (!awake) return null;
  if (!identity) return <WritingEditor instanceName={instanceName} target={{ kind: "new" }} initialError="Sign in to open your drafts." />;
  if (!opened || opened.id !== draftId) return null;
  if ("error" in opened) return <WritingEditor instanceName={instanceName} target={{ kind: "new" }} initialError={opened.error} />;
  return (
    <WritingEditor
      instanceName={instanceName}
      target={{ kind: "new" }}
      initialTitle={opened.draft.title}
      initialBody={opened.draft.body}
      initialDraftId={opened.draft.id}
    />
  );
}

const never = () => () => {};
