// SPDX-License-Identifier: Apache-2.0
/**
 * "Get a server's chain with OpenSSL" under the paste field (S-06-17): host
 * and port make a command to copy; its output is pasted above. The app
 * itself makes no connection (U14).
 */
import { CaretDownIcon, CaretRightIcon } from "@phosphor-icons/react";
import { Fragment, useId, useRef, useState } from "react";
import { SegmentedControl } from "../../components/SegmentedControl.tsx";
import { CopyButton } from "../../components/values/CopyButton.tsx";
import { useT } from "../../i18n/useT.ts";
import {
  DEFAULT_PORT,
  EXAMPLE_HOST,
  isValidHost,
  isValidPort,
  opensslCommand,
  type Shell,
} from "./serverChain.ts";
import styles from "./InputPanel.module.css";

export function ServerChainHint() {
  const t = useT();
  const regionId = useId();
  const hostId = useId();
  const portId = useId();
  const hostErrorId = useId();
  const portErrorId = useId();
  const [open, setOpen] = useState(false);
  const [host, setHost] = useState("");
  const [port, setPort] = useState(DEFAULT_PORT);
  const [shell, setShell] = useState<Shell>("unix");
  // An invalid entry keeps the last valid value in the command (S-06-18).
  const lastHost = useRef(EXAMPLE_HOST);
  const lastPort = useRef(DEFAULT_PORT);
  const hostOk = host === "" || isValidHost(host);
  const portOk = isValidPort(port);
  if (host !== "" && hostOk) {
    lastHost.current = host;
  } else if (host === "") {
    lastHost.current = EXAMPLE_HOST;
  }
  if (portOk) {
    lastPort.current = port;
  }
  const command = opensslCommand(lastHost.current, lastPort.current, shell);
  return (
    <div className={styles.serverChain}>
      <button
        type="button"
        className={styles.serverChainToggle}
        aria-expanded={open}
        aria-controls={regionId}
        onClick={() => {
          setOpen((current) => !current);
        }}
      >
        {open ? <CaretDownIcon aria-hidden /> : <CaretRightIcon aria-hidden />}
        {t("serverChain.toggle")}
      </button>
      {open && (
        <div id={regionId} className={styles.serverChainBody}>
          <div className={styles.serverChainFields}>
            <div className={styles.serverChainField}>
              <label htmlFor={hostId}>{t("serverChain.host")}</label>
              <input
                id={hostId}
                className={styles.serverChainInput}
                value={host}
                placeholder={EXAMPLE_HOST}
                spellCheck={false}
                autoComplete="off"
                aria-invalid={!hostOk}
                aria-describedby={hostOk ? undefined : hostErrorId}
                onChange={(event) => {
                  setHost(event.target.value.trim());
                }}
              />
            </div>
            <div className={styles.serverChainPort}>
              <label htmlFor={portId}>{t("serverChain.port")}</label>
              <input
                id={portId}
                className={styles.serverChainInput}
                value={port}
                inputMode="numeric"
                spellCheck={false}
                autoComplete="off"
                aria-invalid={!portOk}
                aria-describedby={portOk ? undefined : portErrorId}
                onChange={(event) => {
                  setPort(event.target.value.trim());
                }}
              />
            </div>
          </div>
          {!hostOk && (
            <p id={hostErrorId} className={styles.serverChainError}>
              {t("serverChain.hostInvalid")}
            </p>
          )}
          {!portOk && (
            <p id={portErrorId} className={styles.serverChainError}>
              {t("serverChain.portInvalid")}
            </p>
          )}
          <SegmentedControl
            aria-label={t("serverChain.shell")}
            size="small"
            items={[
              { id: "unix", label: t("serverChain.unix") },
              { id: "windows", label: t("serverChain.windows") },
            ]}
            selected={shell}
            onChange={setShell}
          />
          <div className={styles.serverChainCommand}>
            {/* Breaks only between words, never after a hyphen. */}
            <code>
              {command.split(" ").map((word, index) => (
                <Fragment key={index}>
                  {index > 0 && " "}
                  <span className={styles.serverChainWord}>{word}</span>
                </Fragment>
              ))}
            </code>
            <CopyButton value={command} what={t("serverChain.command")} />
          </div>
          <p className={styles.pasteHint}>{t("serverChain.note")}</p>
        </div>
      )}
    </div>
  );
}
