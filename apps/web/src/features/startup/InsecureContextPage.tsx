// SPDX-License-Identifier: Apache-2.0
import { LockSimpleOpenIcon } from "@phosphor-icons/react";
import { useT } from "../../i18n/useT.ts";
import { StartBlockedPage } from "./StartBlockedPage.tsx";

/** Shown instead of the app when WebCrypto is unavailable. */
export function InsecureContextPage() {
  const t = useT();
  return (
    <StartBlockedPage
      icon={LockSimpleOpenIcon}
      title={t("insecure.title")}
      body={t("insecure.body")}
      fix={t("insecure.fix")}
    />
  );
}
