"use client";

import { useEffect, useRef, useState } from "react";
import type { TiptapDoc } from "@/core/db";
import type { Identity } from "@/editor/identity";
import { sendDraft } from "./serverDrafts";
import { draftFingerprint } from "./useDraft";

const SAVE_DELAY_MS = 1500;

export type ServerDraftState =
  | { kind: "none" }
  | { kind: "saving" }
  | { kind: "saved"; at: number }
  | { kind: "error"; error: string };

interface ServerDraftOptions {
  identity: Identity | null;
  /** The draft opened in the editor, if it came from one. */
  initialId: number | null;
  title: string;
  body: TiptapDoc | null;
  /** Called with the id when a draft is first kept. */
  onCreated?: (id: number) => void;
}

/**
 * A draft kept on the paper. Nothing is sent until the writer presses "Save
 * draft"; from then on each change is saved over it shortly after it is made.
 */
export function useServerDraft({ identity, initialId, title, body, onCreated }: ServerDraftOptions) {
  const [id, setId] = useState(initialId);
  const [state, setState] = useState<ServerDraftState>(initialId === null ? { kind: "none" } : { kind: "saved", at: 0 });
  const lastSaved = useRef<string | null>(initialId === null ? null : draftFingerprint(title, body));
  const latest = useRef({ identity, title, body, onCreated });
  /** Whether a save is on its way, so that two never race to make the same draft. */
  const inFlight = useRef(false);
  useEffect(() => {
    latest.current = { identity, title, body, onCreated };
  });

  /** A change made while a save was on its way, to be sent when it lands. */
  const again = useRef(false);

  const send = async (draftId: number | null): Promise<number | null> => {
    const { identity: who, title: t, body: b } = latest.current;
    if (!who || !b) return draftId;
    if (inFlight.current) {
      again.current = true;
      return draftId;
    }
    inFlight.current = true;
    again.current = false;
    const fingerprint = draftFingerprint(t, b);
    setState({ kind: "saving" });
    const result = await sendDraft(who, draftId, { title: t, body: b });
    inFlight.current = false;
    if (!result.ok) {
      setState({ kind: "error", error: result.error });
      return draftId;
    }
    lastSaved.current = fingerprint;
    setState({ kind: "saved", at: result.value.savedAt });
    if (again.current && draftId !== null) void send(draftId);
    return result.value.id;
  };

  /** "Save draft": keeps a new draft, or saves over this one at once. */
  const saveNow = async () => {
    const saved = await send(id);
    if (saved !== null && id === null) {
      setId(saved);
      latest.current.onCreated?.(saved);
    }
  };

  // Once there is a draft, keep it up to date. A failed save is tried again at the next change.
  const fingerprint = body ? draftFingerprint(title, body) : null;
  useEffect(() => {
    if (id === null || fingerprint === null || fingerprint === lastSaved.current) return;
    const timer = setTimeout(() => void send(id), SAVE_DELAY_MS);
    return () => clearTimeout(timer);
    // `send` reads the latest text itself; only a change of text or draft should start the clock.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, fingerprint]);

  return { id, state, saveNow };
}
