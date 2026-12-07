import { useEffect, useRef, type DependencyList } from "react";

const IGNORED_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

export type KeyEventTargetLike =
  | EventTarget
  | { tagName?: string; isContentEditable?: boolean }
  | null
  | undefined;

export function shouldIgnoreKeyEvent(target: KeyEventTargetLike): boolean {
  if (!target || typeof target !== "object") return false;
  if ("isContentEditable" in target && target.isContentEditable === true) {
    return true;
  }
  if ("tagName" in target && typeof target.tagName === "string") {
    return IGNORED_TAGS.has(target.tagName.toUpperCase());
  }
  return false;
}

export function isGameKeysEnabled(
  enabledOrDeps?: boolean | DependencyList,
  enabled?: boolean,
): boolean {
  if (typeof enabledOrDeps === "boolean") {
    return enabledOrDeps;
  }
  return enabled ?? true;
}

export function useGameKeys(
  handler: (event: KeyboardEvent) => void,
  enabledOrDeps?: boolean | DependencyList,
  enabled?: boolean,
): void {
  const isEnabled = isGameKeysEnabled(enabledOrDeps, enabled);
  const handlerRef = useRef(handler);

  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    if (!isEnabled || typeof window === "undefined") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (shouldIgnoreKeyEvent(event.target)) return;
      handlerRef.current(event);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isEnabled]);
}
