"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { EditorArea } from "@/lib/cms/website-editor";
import { notifyDraftsChanged } from "@/lib/cms/publish-awareness";
import { DraftSavedNotice } from "../DraftSavedNotice";
import styles from "./editor.module.css";

const messages = {
  invalid: "Check the draft fields and try again.",
  unauthenticated: "Your session expired. Sign in again in a separate tab to keep these edits.",
  forbidden: "Your account does not have permission to make this change.",
  conflict: "This draft changed or the record already exists. Your entries are still here.",
  unavailable: "The change could not be completed. Try again in a moment.",
};

export function DraftForm({ area, endpoint, returnPath, kind, id, revision, parent, label, children, deleteDraft, fixedFields, openRecordAt, afterDelete, keepValuesOnCreate }: {
  kind: string;
  id?: string;
  revision?: number;
  parent?: string;
  label: string;
  children: ReactNode;
  deleteDraft?: boolean;
  fixedFields?: Readonly<Record<string, string>>;
  openRecordAt?: string;
  afterDelete?: string;
  keepValuesOnCreate?: boolean;
} & ({ area: EditorArea; endpoint?: never; returnPath?: never } | { area?: never; endpoint: string; returnPath: string })) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ message: string; code: keyof typeof messages | "saved" } | null>(null);
  const sending = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const activeIdRef = useRef<string | undefined>(id);
  const baseline = useRef<number | null>(null);
  const latestSaved = useRef(revision ?? 0);
  const edited = useRef(new Set<string>());

  useEffect(() => {
    if (id !== undefined) {
      activeIdRef.current = id;
    }
    if (revision !== undefined) {
      latestSaved.current = Math.max(revision, latestSaved.current);
    }
  }, [id, revision]);

  function markEdited(target: EventTarget | null) {
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement
    ) {
      if (!target.name || target.name === "kind" || target.name === "id" || target.name === "revision" || target.name === "parent") return;
      edited.current.add(target.name);
      if ((activeIdRef.current !== undefined || revision !== undefined) && baseline.current === null) {
        baseline.current = Math.max(revision ?? 0, latestSaved.current);
      }
    }
  }

  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const onNativeChange = (event: Event) => markEdited(event.target);
    form.addEventListener("change", onNativeChange);
    return () => form.removeEventListener("change", onNativeChange);
  });
  const action = endpoint ?? "/api/admin/content/" + area;
  const editorPath = returnPath ?? "/admin/content/" + area;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    const form = event.currentTarget;
    const effectiveId = activeIdRef.current;
    const data = new URLSearchParams({ ...fixedFields, kind });
    if (effectiveId) {
      data.set("id", effectiveId);
      data.set("revision", String(baseline.current ?? Math.max(revision ?? 0, latestSaved.current)));
    } else if (parent) data.set("parent", parent);
    for (const [key, value] of new FormData(form)) {
      if (typeof value === "string" && (!effectiveId || edited.current.has(key))) data.set(key, value);
    }
    sending.current = true;
    setPending(true);
    setResult(null);
    try {
      const response = await fetch(action, { method: "POST", body: data, cache: "no-store", headers: { Accept: "application/json" } });
      const outcome = await response.json();
      if (!(response.ok && Number.isInteger(outcome.revision))) {
        const code = typeof outcome.code === "string" && Object.hasOwn(messages, outcome.code)
          ? outcome.code as keyof typeof messages : "unavailable";
        setResult({ code, message: (code === "invalid" || code === "conflict") && typeof outcome.message === "string" ? outcome.message : messages[code] });
        return;
      }
      if (deleteDraft && outcome.deleted === true) {
        notifyDraftsChanged();
        router.replace((afterDelete ?? editorPath) + "?result=deleted", { scroll: false });
        router.refresh();
        return;
      }
      if (openRecordAt && typeof outcome.id === "string") {
        notifyDraftsChanged();
        router.push(openRecordAt + "/" + encodeURIComponent(outcome.id));
        return;
      }
      latestSaved.current = outcome.revision;
      baseline.current = null;
      edited.current.clear();
      const createdId = response.headers.get("X-CMS-Draft-Id") ?? (typeof outcome.id === "string" ? outcome.id : undefined);
      if (!effectiveId && keepValuesOnCreate && createdId) {
        activeIdRef.current = createdId;
      } else if (!effectiveId) {
        form.reset();
      }
      setResult({
        code: "saved",
        message: "Draft saved successfully. This change is not live on your website yet. Go to Publishing to review and publish your pending changes.",
      });
      notifyDraftsChanged();
      router.refresh();
    } catch {
      setResult({ code: "unavailable", message: messages.unavailable });
    } finally {
      sending.current = false;
      setPending(false);
    }
  }

  return (
    <form ref={formRef} action={action} method="post" onSubmit={submit} onChange={(event) => {
      markEdited(event.target);
    }} aria-busy={pending}>
      <input type="hidden" name="kind" value={kind} />
      {Object.entries(fixedFields ?? {}).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      {id && revision !== undefined && <>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="revision" value={revision} />
      </>}
      {!id && parent && <input type="hidden" name="parent" value={parent} />}
      <fieldset disabled={pending} className={styles.formFields} aria-label={label}>
        {children}
      </fieldset>
      <div className={styles.actions}>
        <button className={styles.button} data-danger={deleteDraft || undefined} type="submit" disabled={pending}>{pending ? (deleteDraft ? "Deleting…" : "Saving…") : label}</button>
        {result && result.code !== "saved" && (
          <div className={styles.feedback}>
            <p role="alert" data-outcome={result.code}>{result.message}</p>
            {result.code === "conflict" && (
              <button type="button" className={styles.secondary} onClick={() => window.location.reload()}>Reload draft</button>
            )}
            {result.code === "unauthenticated" && (
              <a href={"/admin/login?next=" + encodeURIComponent(editorPath)} target="_blank" rel="noopener noreferrer">Sign in</a>
            )}
          </div>
        )}
      </div>
      {result && result.code === "saved" && <DraftSavedNotice message={result.message} />}
    </form>
  );
}
