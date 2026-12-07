// SPDX-License-Identifier: Apache-2.0
import {
  Button,
  Dialog,
  DialogTrigger,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import { useT } from "../../i18n/useT.ts";
import controls from "../../components/controls.module.css";
import styles from "./AboutDialog.module.css";

export const SOURCE_URL = "https://github.com/c0ball/pki-inspector";

/** Version, commit, license and third-party notices of the running build (S-01-19). */
export function AboutDialog() {
  const t = useT();
  return (
    <DialogTrigger>
      <Button className={controls.button}>{t("about.open")}</Button>
      <ModalOverlay className={styles.overlay} isDismissable>
        <Modal className={styles.modal}>
          <Dialog className={styles.dialog}>
            <Heading slot="title" className={styles.title}>
              {t("about.title")}
            </Heading>
            <p>{t("about.privacy")}</p>
            <dl className={styles.facts}>
              <dt>{t("about.version")}</dt>
              <dd>{__APP_VERSION__}</dd>
              <dt>{t("about.commit")}</dt>
              <dd className={styles.mono}>{__APP_COMMIT__}</dd>
              <dt>{t("about.license")}</dt>
              <dd>{t("about.licenseName")}</dd>
              <dt>{t("about.source")}</dt>
              <dd>
                <a href={SOURCE_URL} target="_blank" rel="noreferrer">
                  {SOURCE_URL.replace("https://", "")}
                </a>
              </dd>
              <dt>{t("about.thirdParty")}</dt>
              <dd>
                <a
                  href="./THIRD-PARTY-NOTICES.txt"
                  target="_blank"
                  rel="noreferrer"
                >
                  THIRD-PARTY-NOTICES.txt
                </a>
              </dd>
            </dl>
            <div className={styles.actions}>
              <Button slot="close" className={controls.primary} autoFocus>
                {t("about.close")}
              </Button>
            </div>
          </Dialog>
        </Modal>
      </ModalOverlay>
    </DialogTrigger>
  );
}
