// SPDX-License-Identifier: Apache-2.0
import {
  LockSimpleIcon,
  PlusIcon,
  TrayArrowDownIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { Button, DropZone, FileTrigger, Text } from "react-aria-components";
import controls from "../../components/controls.module.css";
import { IconButton } from "../../components/IconButton.tsx";
import { Loading } from "../../components/Loading.tsx";
import { Notice } from "../../components/Notice.tsx";
import { Panel } from "../../components/Panel.tsx";
import { useT } from "../../i18n/useT.ts";
import { useEngine } from "../../state/engine.ts";
import { Inventory } from "../inventory/Inventory.tsx";
import {
  maxInputBytes,
  useInputActions,
  useInputNotices,
} from "./inputActions.ts";
import { PasteField } from "./PasteField.tsx";
import { useGlobalPaste } from "./useGlobalPaste.ts";
import styles from "./InputPanel.module.css";

const limitText = `${String(Math.round(maxInputBytes / 1024 / 1024))} MB`;

/**
 * Input and inventory (mockups 01 and 02): drop, choose or paste inputs; each
 * input appears as a card with what was found in it.
 */
export function InputPanel() {
  const t = useT();
  const snapshot = useEngine((state) => state.snapshot);
  const busy = useEngine((state) => state.busy);
  const clear = useEngine((state) => state.clear);
  const removeInput = useEngine((state) => state.removeInput);
  const notices = useInputNotices((state) => state.notices);
  const dismiss = useInputNotices((state) => state.dismiss);
  const clearNotices = useInputNotices((state) => state.clear);
  const { addFiles, addText, addDropped } = useInputActions();
  useGlobalPaste(
    (text) => void addText(text),
    (files) => void addFiles(files),
  );

  const empty = snapshot.inputs.length === 0;
  const onSelect = (files: FileList | null): void => {
    void addFiles(files === null ? [] : Array.from(files));
  };
  return (
    <Panel
      area="input"
      tone="window"
      title={empty ? t("panel.input.title") : t("panel.inventory.title")}
      {...(empty
        ? {}
        : {
            detail: t("inventory.objectCount", {
              count: snapshot.objects.length,
            }),
          })}
      tools={
        empty ? undefined : (
          <>
            <FileTrigger allowsMultiple onSelect={onSelect}>
              <IconButton
                label={t("input.addFiles")}
                icon={<PlusIcon aria-hidden />}
              />
            </FileTrigger>
            <IconButton
              label={t("input.clearAll")}
              icon={<TrashIcon aria-hidden />}
              onPress={() => {
                clearNotices();
                void clear();
              }}
            />
          </>
        )
      }
    >
      <DropZone
        className={styles.dropTarget}
        aria-label={t("input.dropTitle")}
        getDropOperation={() => "copy"}
        onDrop={(event) => {
          void addDropped(event.items);
        }}
      >
        <div className={styles.content}>
          {busy && (
            <div className={styles.loading}>
              <Loading label={t("state.loading")} />
            </div>
          )}
          {notices.map((notice) => (
            <Notice
              key={notice.id}
              state="warning"
              role="alert"
              title={
                notice.kind === "too-large"
                  ? t("input.tooLarge", { name: notice.name, limit: limitText })
                  : t("input.folderSkipped", { name: notice.name })
              }
              onDismiss={() => {
                dismiss(notice.id);
              }}
            />
          ))}
          {empty ? (
            <>
              <div className={styles.start}>
                <TrayArrowDownIcon className={styles.startIcon} aria-hidden />
                <Text slot="label" className={styles.startTitle}>
                  {t("input.dropTitle")}
                </Text>
                <p className={styles.startBody}>{t("input.dropBody")}</p>
                <FileTrigger allowsMultiple onSelect={onSelect}>
                  <Button className={controls.button}>
                    {t("input.chooseFiles")}
                  </Button>
                </FileTrigger>
              </div>
              <PasteField
                label={t("input.pasteLabel")}
                onSubmit={(text) => void addText(text)}
              />
              <p className={styles.privacy}>
                <LockSimpleIcon aria-hidden />
                {t("input.privacy")}
              </p>
            </>
          ) : (
            <Inventory
              snapshot={snapshot}
              onRemove={(id) => void removeInput(id)}
              pasteField={
                <PasteField
                  label={t("input.pasteMore")}
                  onSubmit={(text) => void addText(text)}
                />
              }
            />
          )}
        </div>
        <div className={styles.dropHint} aria-hidden>
          {t("input.dropActive")}
        </div>
      </DropZone>
    </Panel>
  );
}
