// SPDX-License-Identifier: Apache-2.0
/**
 * The chain as a typographic spine (direction C, E19): a continuous line with
 * markers, large names and status labels on the edges. The app's chain and
 * the mockups render with these components.
 */
import type { KeyboardEvent, ReactNode } from "react";
import styles from "./Spine.module.css";

export type Marker =
  "ok" | "expiring" | "expired" | "placeholder" | "unverifiable";

export function Spine({
  children,
  size = "regular",
  label,
}: {
  readonly children: ReactNode;
  /** Compact: a branch beside the main path. */
  readonly size?: "regular" | "compact";
  readonly label?: string;
}) {
  return (
    <ol
      className={styles.spine}
      data-size={size}
      aria-label={label}
      onKeyDown={moveAlongSpine}
    >
      {children}
    </ol>
  );
}

/**
 * Arrow up and down move the focus between the nodes of the same spine
 * (S-05-13); a branch inside a box is a spine of its own.
 */
function moveAlongSpine(event: KeyboardEvent<HTMLOListElement>): void {
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") {
    return;
  }
  const spine = event.currentTarget;
  const target = event.target as HTMLElement;
  if (!target.matches("[data-spine-node]") || target.closest("ol") !== spine) {
    return;
  }
  const nodes = Array.from(
    spine.querySelectorAll<HTMLElement>("[data-spine-node]"),
  ).filter((node) => node.closest("ol") === spine);
  const next =
    nodes[nodes.indexOf(target) + (event.key === "ArrowUp" ? -1 : 1)];
  if (next !== undefined) {
    event.preventDefault();
    next.focus();
  }
}

interface SpineNodeProps {
  readonly marker: Marker;
  readonly name: ReactNode;
  readonly meta: ReactNode;
  readonly selected?: boolean;
  readonly onSelect?: () => void;
  /** Objects beside the spine: keys, unrelated certificates. */
  readonly aside?: ReactNode;
  /** The leaf gets the largest name. */
  readonly emphasis?: "leaf" | "placeholder" | "regular";
  /** The line continues above / below this node. */
  readonly lineAbove?: "solid" | "dashed" | "none";
  readonly lineBelow?: "solid" | "dashed" | "none";
}

export function SpineNode({
  marker,
  name,
  meta,
  selected = false,
  onSelect,
  aside,
  emphasis = "regular",
  lineAbove = "solid",
  lineBelow = "solid",
}: SpineNodeProps) {
  const content = (
    <>
      <span className={styles.marker} data-marker={marker} aria-hidden />
      <span className={styles.nodeText}>
        <span className={styles.nodeName}>
          <span>{name}</span>
        </span>
        <span className={styles.nodeMeta}>{meta}</span>
      </span>
    </>
  );
  return (
    <li
      className={styles.node}
      data-emphasis={emphasis}
      data-aside={aside !== undefined || undefined}
      data-above={lineAbove}
      data-below={lineBelow}
    >
      {onSelect === undefined ? (
        // Not selectable, e.g. a missing issuer: no button, no tab stop.
        <div className={styles.nodeButton}>{content}</div>
      ) : (
        <button
          type="button"
          className={styles.nodeButton}
          aria-current={selected ? "true" : undefined}
          data-spine-node=""
          onClick={onSelect}
        >
          {content}
        </button>
      )}
      {aside !== undefined && <div className={styles.asideSlot}>{aside}</div>}
    </li>
  );
}

export function SpineEdge({
  line = "solid",
  children,
}: {
  /** `none`: a note under or above the spine, e.g. "Issues 3 certificates". */
  readonly line?: "solid" | "dashed" | "none";
  readonly children: ReactNode;
}) {
  return (
    <li className={styles.edge} data-line={line}>
      {children}
    </li>
  );
}

interface SpineAsideProps {
  readonly tone?: "error" | "neutral";
  readonly label?: ReactNode;
  readonly children: ReactNode;
}

/** A dashed box beside the spine for objects that are not in the path. */
export function SpineAside({
  tone = "neutral",
  label,
  children,
}: SpineAsideProps) {
  return (
    <aside className={styles.aside} data-tone={tone}>
      {label !== undefined && (
        <span className={styles.asideLabel}>{label}</span>
      )}
      {children}
    </aside>
  );
}

export function SpineAsideObject({
  selected = false,
  onSelect,
  children,
}: {
  readonly selected?: boolean;
  readonly onSelect?: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={styles.asideObject}
      aria-current={selected ? "true" : undefined}
      onClick={onSelect}
    >
      {children}
    </button>
  );
}

/** A URL in the spine, e.g. the AIA location of a missing issuer. */
export function SpineUrl({ children }: { readonly children: ReactNode }) {
  return <span className={styles.url}>{children}</span>;
}
