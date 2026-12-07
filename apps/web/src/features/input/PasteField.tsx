// SPDX-License-Identifier: Apache-2.0
import { useId, useState } from "react";
import { Button } from "react-aria-components";
import controls from "../../components/controls.module.css";
import { useT } from "../../i18n/useT.ts";
import { ServerChainHint } from "./ServerChainHint.tsx";
import styles from "./InputPanel.module.css";

interface PasteFieldProps {
  readonly label: string;
  readonly onSubmit: (text: string) => void;
}

/**
 * Text field for pasted PEM, Base64 or Vault output. The text goes to the
 * worker once and the field is emptied (S-01-12).
 */
export function PasteField({ label, onSubmit }: PasteFieldProps) {
  const t = useT();
  const id = useId();
  const hintId = useId();
  const [text, setText] = useState("");
  const submit = (): void => {
    if (text.trim() === "") {
      return;
    }
    onSubmit(text);
    setText("");
  };
  return (
    <div className={styles.paste}>
      <label className={styles.pasteLabel} htmlFor={id}>
        {label}
      </label>
      <textarea
        id={id}
        className={styles.pasteField}
        placeholder={t("input.pastePlaceholder")}
        rows={5}
        spellCheck={false}
        autoComplete="off"
        aria-describedby={hintId}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            submit();
          }
        }}
      />
      <div className={styles.pasteActions}>
        <p id={hintId} className={styles.pasteHint}>
          {t("input.pasteHint")}
        </p>
        <Button
          className={controls.primary}
          isDisabled={text.trim() === ""}
          onPress={submit}
        >
          {t("input.analyse")}
        </Button>
      </div>
      <ServerChainHint />
    </div>
  );
}
