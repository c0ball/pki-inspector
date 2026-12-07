// SPDX-License-Identifier: Apache-2.0
import { useEffect, useRef } from "react";

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target.isContentEditable
  );
}

/**
 * Pasting anywhere in the app adds the clipboard as an input (S-02-18),
 * except into fields and while a dialog is open.
 */
export function useGlobalPaste(
  onText: (text: string) => void,
  onFiles: (files: File[]) => void,
): void {
  const handlers = useRef({ onText, onFiles });
  useEffect(() => {
    handlers.current = { onText, onFiles };
  });

  useEffect(() => {
    const listener = (event: ClipboardEvent): void => {
      if (
        isEditable(event.target) ||
        document.querySelector('[role="dialog"]') !== null
      ) {
        return;
      }
      const data = event.clipboardData;
      if (data === null) {
        return;
      }
      const files = Array.from(data.files);
      const text = data.getData("text/plain");
      if (files.length === 0 && text.trim() === "") {
        return;
      }
      event.preventDefault();
      if (files.length > 0) {
        handlers.current.onFiles(files);
      } else {
        handlers.current.onText(text);
      }
    };
    document.addEventListener("paste", listener);
    return () => {
      document.removeEventListener("paste", listener);
    };
  }, []);
}
