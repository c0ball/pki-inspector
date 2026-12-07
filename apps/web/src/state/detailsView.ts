// SPDX-License-Identifier: Apache-2.0
import { create } from "zustand";

export type DetailsTab = "details" | "comparison";

interface DetailsViewState {
  /** The open tab of the details pane (S-06-12). */
  readonly tab: DetailsTab;
  /** Kind of the object the tab was chosen for: "csr", "certificate" … */
  readonly kind: string | null;
  readonly setTab: (tab: DetailsTab) => void;
  /** A new kind of object opens its default tab; the same kind keeps it. */
  readonly follow: (kind: string, defaultTab: DetailsTab) => void;
}

export const useDetailsView = create<DetailsViewState>()((set) => ({
  tab: "details",
  kind: null,
  setTab: (tab) => {
    set({ tab });
  },
  follow: (kind, defaultTab) => {
    set((state) => (state.kind === kind ? state : { kind, tab: defaultTab }));
  },
}));
