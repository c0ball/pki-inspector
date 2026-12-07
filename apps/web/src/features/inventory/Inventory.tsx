// SPDX-License-Identifier: Apache-2.0
/**
 * The inventory after mockup 03 (S-03-7): inputs as compact rows that open
 * into their card, then every object with its validity, sortable, and the
 * check time. New inputs open once, so what was just found is visible
 * (mockup 02).
 */
import {
  CaretRightIcon,
  ClipboardTextIcon,
  FileTextIcon,
  XIcon,
} from "@phosphor-icons/react";
import type { InputId, ObjectId, Snapshot } from "@pki-inspector/core";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Button,
  Disclosure,
  DisclosurePanel,
  Heading,
} from "react-aria-components";
import { IconButton } from "../../components/IconButton.tsx";
import { ObjectList } from "../../components/ObjectList.tsx";
import { SegmentedControl } from "../../components/SegmentedControl.tsx";
import { StatusMark } from "../../components/status/StatusMark.tsx";
import { UnsafeText } from "../../components/values/UnsafeText.tsx";
import { useT } from "../../i18n/useT.ts";
import { usePreferences } from "../../state/preferences.ts";
import { useSelection } from "../../state/selection.ts";
import { CheckTimeDialog } from "./CheckTimeDialog.tsx";
import { fragmentsOf, objectOf } from "./describe.ts";
import { InputCard } from "./InputCard.tsx";
import { objectList, type ObjectSort } from "./objects.ts";
import styles from "./Inventory.module.css";

interface InventoryProps {
  readonly snapshot: Snapshot;
  readonly onRemove: (id: InputId) => void;
  /** The paste field, placed below the inputs. */
  readonly pasteField: ReactNode;
}

function hasKey(snapshot: Snapshot, inputId: InputId): boolean {
  const input = snapshot.inputs.find((entry) => entry.id === inputId);
  return input === undefined
    ? false
    : fragmentsOf(snapshot, input).some(
        (fragment) => objectOf(snapshot, fragment)?.kind === "private-key",
      );
}

export function Inventory({ snapshot, onRemove, pasteField }: InventoryProps) {
  const t = useT();
  const locale = usePreferences((state) => state.locale);
  const selected = useSelection((state) => state.selected);
  const select = useSelection((state) => state.select);
  const [sort, setSort] = useState<ObjectSort>("validity");
  const [open, setOpen] = useState<ReadonlySet<InputId>>(
    () =>
      new Set(
        snapshot.inputs.length === 1
          ? snapshot.inputs.map((input) => input.id)
          : [],
      ),
  );
  const known = useRef(new Set(snapshot.inputs.map((input) => input.id)));

  // A single new input opens once (mockup 02); several stay closed so the
  // object list stays in view (mockup 03).
  useEffect(() => {
    const added = snapshot.inputs
      .map((input) => input.id)
      .filter((id) => !known.current.has(id));
    for (const id of added) {
      known.current.add(id);
    }
    if (added.length === 1) {
      setOpen((current) => new Set([...current, ...added]));
    }
  }, [snapshot.inputs]);

  const items = objectList(snapshot, sort, t, locale);

  // While nothing is selected, the first leaf in the list's order is
  // (S-05-6); a choice of the user is never replaced.
  const firstChoice = (items.find((item) => item.role === "leaf")?.id ??
    items[0]?.id ??
    null) as ObjectId | null;
  const selectionGone =
    selected === null || !items.some((item) => item.id === selected);
  useEffect(() => {
    if (selectionGone && firstChoice !== selected) {
      select(firstChoice);
    }
  }, [selectionGone, firstChoice, selected, select]);
  return (
    <div className={styles.inventory}>
      <h3 className={styles.listTitleFirst}>{t("inventory.inputs")}</h3>
      <ul className={styles.inputs}>
        {snapshot.inputs.map((input) => {
          const Icon = input.kind === "file" ? FileTextIcon : ClipboardTextIcon;
          const expanded = open.has(input.id);
          return (
            <li key={input.id}>
              <section aria-label={input.name}>
                <Disclosure
                  isExpanded={expanded}
                  onExpandedChange={(next) => {
                    setOpen((current) => {
                      const copy = new Set(current);
                      if (next) {
                        copy.add(input.id);
                      } else {
                        copy.delete(input.id);
                      }
                      return copy;
                    });
                  }}
                >
                  <div className={styles.inputRow}>
                    <Heading level={4} className={styles.inputHeading}>
                      <Button slot="trigger" className={styles.inputTrigger}>
                        <CaretRightIcon
                          className={styles.caret}
                          weight="bold"
                          aria-hidden
                        />
                        <Icon aria-hidden />
                        <span className={styles.inputName}>
                          <UnsafeText value={input.name} />
                        </span>
                        <span
                          className={styles.count}
                          aria-label={t("inventory.parts", {
                            count: fragmentsOf(snapshot, input).length,
                          })}
                        >
                          {fragmentsOf(snapshot, input).length}
                        </span>
                      </Button>
                    </Heading>
                    {hasKey(snapshot, input.id) ? (
                      <StatusMark state="privateKey" variant="symbol" />
                    ) : (
                      <span />
                    )}
                    <IconButton
                      label={t("input.remove", { name: input.name })}
                      icon={<XIcon aria-hidden />}
                      onPress={() => {
                        onRemove(input.id);
                      }}
                    />
                  </div>
                  <DisclosurePanel className={styles.panel}>
                    <InputCard
                      snapshot={snapshot}
                      input={input}
                      showHead={false}
                      onRemove={() => {
                        onRemove(input.id);
                      }}
                      onSelect={(id: ObjectId) => {
                        select(id);
                      }}
                      selected={selected}
                    />
                  </DisclosurePanel>
                </Disclosure>
              </section>
            </li>
          );
        })}
      </ul>
      {items.length > 0 && (
        <>
          <div className={styles.listHead}>
            <h3 className={styles.listHeadTitle}>{t("inventory.objects")}</h3>
            <SegmentedControl
              size="small"
              aria-label={t("inventory.sortBy")}
              items={[
                { id: "validity", label: t("inventory.sortValidity") },
                { id: "name", label: t("inventory.sortName") },
              ]}
              selected={sort}
              onChange={setSort}
            />
          </div>
          <ObjectList
            aria-label={t("inventory.objects")}
            items={items}
            selected={selected}
            onSelect={(id) => {
              select(id as ObjectId);
            }}
          />
        </>
      )}
      <CheckTimeDialog />
      <div className={styles.paste}>{pasteField}</div>
    </div>
  );
}
