// SPDX-License-Identifier: Apache-2.0
import { InfoIcon } from "@phosphor-icons/react";
import { ALGORITHM_GUIDANCE_DATE } from "@pki-inspector/core";
import { formatDate } from "../../components/format/date.ts";
import { usePreferences } from "../../state/preferences.ts";
import { Dialog } from "../../components/Dialog.tsx";
import { IconButton } from "../../components/IconButton.tsx";
import { Fields } from "../../components/values/Fields.tsx";
import { useT } from "../../i18n/useT.ts";
import styles from "./AboutDialog.module.css";

export const SOURCE_URL = "https://github.com/c0ball/pki-inspector";

/** Version, commit, license and third-party notices of the running build (S-01-19). */
export function AboutDialog() {
  const t = useT();
  const locale = usePreferences((state) => state.locale);
  return (
    <Dialog
      trigger={
        <IconButton label={t("about.open")} icon={<InfoIcon aria-hidden />} />
      }
      title={t("about.title")}
      closeLabel={t("about.close")}
    >
      <p className={styles.privacy}>
        {t("about.privacy")} {t("about.host")}
      </p>
      <Fields
        wideLabels
        fields={[
          { label: t("about.version"), value: __APP_VERSION__ },
          {
            label: t("about.commit"),
            value: <code className={styles.mono}>{__APP_COMMIT__}</code>,
          },
          {
            label: t("about.guidance"),
            value: formatDate(ALGORITHM_GUIDANCE_DATE, locale),
          },
          { label: t("about.license"), value: t("about.licenseName") },
          {
            label: t("about.source"),
            value: (
              <a href={SOURCE_URL} target="_blank" rel="noreferrer">
                {SOURCE_URL.replace("https://", "")}
              </a>
            ),
          },
          {
            label: t("about.thirdParty"),
            value: (
              <a
                href="./THIRD-PARTY-NOTICES.txt"
                target="_blank"
                rel="noreferrer"
              >
                THIRD-PARTY-NOTICES.txt
              </a>
            ),
          },
        ]}
      />
      <p className={styles.warranty}>{t("about.warranty")}</p>
    </Dialog>
  );
}
