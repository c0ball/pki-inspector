// SPDX-License-Identifier: Apache-2.0
import type { ComponentType } from "react";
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
];
