// SPDX-License-Identifier: Apache-2.0
import type { FindingCode, ObjectId } from "@pki-inspector/core";
import { create } from "zustand";

interface FindingFocusState {
  /** A finding to open in the findings pane, e.g. from a mark in the details. */
  readonly request: {
    readonly code: FindingCode;
    readonly objectId: ObjectId;
  } | null;
  readonly focus: (code: FindingCode, objectId: ObjectId) => void;
  readonly done: () => void;
}

/** Opens a finding from elsewhere in the app (S-09-8). */
export const useFindingFocus = create<FindingFocusState>()((set) => ({
  request: null,
  focus: (code, objectId) => {
    set({ request: { code, objectId } });
  },
  done: () => {
    set({ request: null });
  },
}));
