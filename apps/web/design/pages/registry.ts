// SPDX-License-Identifier: Apache-2.0
import type { ComponentType } from "react";
import {
  ChainScreen,
  ComparisonScreen,
  DetailsScreen,
  ExtremeScreen,
  FindingsScreen,
  WorkerErrorScreen,
} from "../screens/AnalysisScreens.tsx";
import {
  FirstStartScreen,
  InputScreen,
  InventoryScreen,
} from "../screens/InputScreens.tsx";
import {
  CsrDetailsScreen,
  KeyDetailsScreen,
} from "../screens/ObjectScreens.tsx";
import { ReferenceScreen } from "../screens/ReferenceScreen.tsx";
import { ColorsPage } from "./ColorsPage.tsx";
import {
  ControlsPage,
  FeedbackPage,
  ListsPage,
  ValuesPage,
} from "./ComponentPages.tsx";
import { StatusPage } from "./StatusPage.tsx";
import { TypePage } from "./TypePage.tsx";

export interface GalleryPage {
  readonly id: string;
  readonly title: string;
  readonly group: "Foundations" | "Components" | "Screens";
  /** Screens fill the window without gallery chrome, at their real size. */
  readonly screen?: boolean;
  readonly component: ComponentType;
}

export const pages: readonly GalleryPage[] = [
  {
    id: "foundations/colors",
    title: "Colours",
    group: "Foundations",
    component: ColorsPage,
  },
  {
    id: "foundations/type",
    title: "Typography",
    group: "Foundations",
    component: TypePage,
  },
  {
    id: "foundations/status",
    title: "Status and roles",
    group: "Foundations",
    component: StatusPage,
  },
  {
    id: "components/controls",
    title: "Controls",
    group: "Components",
    component: ControlsPage,
  },
  {
    id: "components/feedback",
    title: "Notices and states",
    group: "Components",
    component: FeedbackPage,
  },
  {
    id: "components/lists",
    title: "Lists and tables",
    group: "Components",
    component: ListsPage,
  },
  {
    id: "components/values",
    title: "Values",
    group: "Components",
    component: ValuesPage,
  },
  {
    id: "screens/reference",
    title: "Reference screen",
    group: "Screens",
    screen: true,
    component: ReferenceScreen,
  },
  {
    id: "screens/01-first-start",
    title: "01 First start",
    group: "Screens",
    screen: true,
    component: FirstStartScreen,
  },
  {
    id: "screens/02-input",
    title: "02 Input and recognition",
    group: "Screens",
    screen: true,
    component: InputScreen,
  },
  {
    id: "screens/03-inventory",
    title: "03 Inventory and validity",
    group: "Screens",
    screen: true,
    component: InventoryScreen,
  },
  {
    id: "screens/04-details",
    title: "04 Certificate details",
    group: "Screens",
    screen: true,
    component: DetailsScreen,
  },
  {
    id: "screens/05-chain",
    title: "05 Chain with two paths",
    group: "Screens",
    screen: true,
    component: ChainScreen,
  },
  {
    id: "screens/06-findings",
    title: "06 Findings",
    group: "Screens",
    screen: true,
    component: FindingsScreen,
  },
  {
    id: "screens/07-comparison",
    title: "07 CSR comparison",
    group: "Screens",
    screen: true,
    component: ComparisonScreen,
  },
  {
    id: "screens/08-worker-error",
    title: "08 Worker error",
    group: "Screens",
    screen: true,
    component: WorkerErrorScreen,
  },
  {
    id: "screens/09-extreme",
    title: "09 Extreme data",
    group: "Screens",
    screen: true,
    component: ExtremeScreen,
  },
  {
    id: "screens/10-csr-details",
    title: "10 CSR details",
    group: "Screens",
    screen: true,
    component: CsrDetailsScreen,
  },
  {
    id: "screens/11-key-details",
    title: "11 Key details",
    group: "Screens",
    screen: true,
    component: KeyDetailsScreen,
  },
];
