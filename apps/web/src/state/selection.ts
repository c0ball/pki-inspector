// SPDX-License-Identifier: Apache-2.0
import type { ObjectId } from "@pki-inspector/core";
import { create } from "zustand";

interface SelectionState {
  /** The object shown in the details; shared by list, findings and graph. */
  readonly selected: ObjectId | null;
  readonly select: (id: ObjectId | null) => void;
}

export const useSelection = create<SelectionState>()((set) => ({
  selected: null,
  select: (id) => {
    set({ selected: id });
  },
}));
