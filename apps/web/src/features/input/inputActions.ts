// SPDX-License-Identifier: Apache-2.0
import { defaultEngineLimits } from "@pki-inspector/core";
import { create } from "zustand";
import { useT } from "../../i18n/useT.ts";
import { useEngine } from "../../state/engine.ts";
import type { InputPayload } from "../../worker/protocol.ts";

/** A file the interface did not hand over, with the reason (S-02-7, S-02-18). */
export interface InputNotice {
  readonly id: number;
  readonly kind: "too-large" | "folder";
  readonly name: string;
}

interface NoticeState {
  readonly notices: readonly InputNotice[];
  readonly add: (notice: Omit<InputNotice, "id">) => void;
  readonly dismiss: (id: number) => void;
  readonly clear: () => void;
}

let nextNotice = 1;

export const useInputNotices = create<NoticeState>()((set) => ({
  notices: [],
  add: (notice) => {
    const id = nextNotice;
    nextNotice += 1;
    set((state) => ({ notices: [...state.notices, { ...notice, id }] }));
  },
  dismiss: (id) => {
    set((state) => ({
      notices: state.notices.filter((notice) => notice.id !== id),
    }));
  },
  clear: () => {
    set({ notices: [] });
  },
}));

export const maxInputBytes = defaultEngineLimits.maxInputBytes;

export interface DroppedItem {
  readonly kind: "file" | "directory" | "text";
  readonly name?: string;
  readonly getFile?: () => Promise<File>;
  readonly getText?: (type: string) => Promise<string>;
}

/** Adds files, pasted text and dropped items; files above the limit are never read. */
export function useInputActions(): {
  readonly addFiles: (files: readonly File[]) => Promise<void>;
  readonly addText: (text: string) => Promise<void>;
  readonly addDropped: (items: readonly DroppedItem[]) => Promise<void>;
} {
  const t = useT();
  const addInputs = useEngine((state) => state.addInputs);
  const nextPasteNumber = useEngine((state) => state.nextPasteNumber);
  const notice = useInputNotices((state) => state.add);

  const pasteName = (): string => {
    const number = nextPasteNumber();
    return number === 1
      ? t("input.pastedFirst")
      : t("input.pastedNext", { number });
  };

  const addFiles = async (files: readonly File[]): Promise<void> => {
    const accepted: InputPayload[] = [];
    for (const file of files) {
      // Only the size is looked at; the bytes stay unread (S-01-12).
      if (file.size > maxInputBytes) {
        notice({ kind: "too-large", name: file.name });
      } else {
        accepted.push({ kind: "file", file });
      }
    }
    if (accepted.length > 0) {
      await addInputs(accepted);
    }
  };

  const addText = async (text: string): Promise<void> => {
    if (text.trim() === "") {
      return;
    }
    await addInputs([{ kind: "paste", name: pasteName(), text }]);
  };

  const addDropped = async (items: readonly DroppedItem[]): Promise<void> => {
    const files: File[] = [];
    const texts: string[] = [];
    for (const item of items) {
      if (item.kind === "directory") {
        notice({ kind: "folder", name: item.name ?? "" });
      } else if (item.kind === "file" && item.getFile !== undefined) {
        files.push(await item.getFile());
      } else if (item.kind === "text" && item.getText !== undefined) {
        texts.push(await item.getText("text/plain"));
      }
    }
    await addFiles(files);
    for (const text of texts) {
      await addText(text);
    }
  };

  return { addFiles, addText, addDropped };
}
