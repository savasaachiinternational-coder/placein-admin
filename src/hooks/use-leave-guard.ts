"use client";

import { useCallback, useEffect, useRef } from "react";

const QUESTION = "Discard changes? You have unsaved changes on this page. Choose Cancel to stay and save a draft.";

/** Asks before unsaved work is lost: links and buttons call confirmLeave, and Back and closing the tab are caught here. */
export function useLeaveGuard(pathname: string) {
  const dirty = useRef(false);
  const guarded = useRef(false);
  const setDirty = useCallback((value: boolean) => {
    dirty.current = value;
    if (!value || guarded.current) return;
    // Back cannot be cancelled, so it first lands on this extra copy of the same page.
    guarded.current = true;
    window.history.pushState(window.history.state, "", window.location.href);
  }, []);
  const confirmLeave = useCallback(() => {
    if (!dirty.current) return true;
    const ok = window.confirm(QUESTION);
    if (ok) dirty.current = false;
    return ok;
  }, []);
  useEffect(() => { guarded.current = false; }, [pathname]);
  useEffect(() => {
    const onBack = () => {
      if (!guarded.current) return;
      guarded.current = false;
      if (dirty.current && !window.confirm(QUESTION)) { setDirty(true); return; }
      dirty.current = false;
      window.history.back();
    };
    const onClose = (event: BeforeUnloadEvent) => {
      if (!dirty.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("popstate", onBack);
    window.addEventListener("beforeunload", onClose);
    return () => { window.removeEventListener("popstate", onBack); window.removeEventListener("beforeunload", onClose); };
  }, [setDirty]);
  const isDirty = useCallback(() => dirty.current, []);
  return { setDirty, isDirty, confirmLeave };
}
