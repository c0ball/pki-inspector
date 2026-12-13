// SPDX-License-Identifier: Apache-2.0
/**
 * Steps that bring a live screen into its state, much as a person would:
 * pick an object, press a button, type into a field. Elements are found by
 * their texts in the current language, so every screen works in both.
 */
import type { FindingCode, ObjectId } from "@pki-inspector/core";
import { translate, type MessageParams } from "../../src/i18n/i18n.ts";
import type { MessageKey } from "../../src/i18n/messages.en.ts";
import { useEngine } from "../../src/state/engine.ts";
import { useFindingFocus } from "../../src/state/findingFocus.ts";
import { usePreferences } from "../../src/state/preferences.ts";
import { useSelection } from "../../src/state/selection.ts";

/** A newer live screen took over; the older preparation ends quietly. */
export class Superseded extends Error {}

// Generous: the screenshot container emulates amd64 and runs slowly.
const TIMEOUT_MS = 30_000;
const POLL_MS = 20;

/** The accessible name of a simple control: its label or its text. */
function nameOf(element: Element): string {
  return (element.getAttribute("aria-label") ?? element.textContent).trim();
}

export class Live {
  readonly #isCurrent: () => boolean;

  constructor(isCurrent: () => boolean) {
    this.#isCurrent = isCurrent;
  }

  #check(): void {
    if (!this.#isCurrent()) {
      throw new Superseded();
    }
  }

  /** Runs one engine action, unless a newer screen took over meanwhile. */
  async step<T>(action: () => Promise<T>): Promise<T> {
    this.#check();
    const result = await action();
    this.#check();
    return result;
  }

  /** Waits until `condition` holds. */
  async until(condition: () => boolean, what: string): Promise<void> {
    await this.find(() => (condition() ? true : null), what);
  }

  /** Waits until `lookup` finds something, and returns it. */
  async find<T>(lookup: () => T | null | undefined, what: string): Promise<T> {
    const deadline = performance.now() + TIMEOUT_MS;
    for (;;) {
      this.#check();
      const found = lookup();
      if (found !== null && found !== undefined) {
        return found;
      }
      if (performance.now() > deadline) {
        throw new Error(`Live screen: gave up waiting for ${what}`);
      }
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    }
  }

  /** A text of the app in the current language. */
  text(key: MessageKey, params?: MessageParams): string {
    return translate(usePreferences.getState().locale, key, params);
  }

  /** The certificate whose subject starts with this common name. */
  certificate(commonName: string): ObjectId {
    const name = `CN=${commonName}`;
    const found = useEngine
      .getState()
      .snapshot.objects.find(
        (object) =>
          object.kind === "certificate" &&
          !("parseError" in object) &&
          (object.subject.display === name ||
            object.subject.display.startsWith(`${name},`)),
      );
    if (found === undefined) {
      throw new Error(`Live screen: no certificate ${name}`);
    }
    return found.id;
  }

  /** Shows an object in the details, as a click in the list does. */
  select(id: ObjectId): void {
    this.#check();
    useSelection.getState().select(id);
  }

  /** Opens a finding about an object and scrolls it to the pane's top. */
  async openFinding(code: FindingCode, id: ObjectId): Promise<void> {
    this.select(id);
    useFindingFocus.getState().focus(code, id);
    const row = await this.find(
      () =>
        document
          .querySelector('[data-area="findings"] [aria-expanded="true"]')
          ?.closest<HTMLElement>("[data-finding-key]"),
      `the finding ${code}`,
    );
    // After the pane's own scrolling to the nearest edge.
    await pause();
    scrollIntoPane(row, 0);
  }

  /** Presses the button with this text or accessible name. */
  async press(key: MessageKey, params?: MessageParams): Promise<void> {
    const name = this.text(key, params);
    const button = await this.find(
      () =>
        Array.from(
          document.querySelectorAll<HTMLElement>("button, [role='button']"),
        ).find((element) => nameOf(element) === name),
      `the button “${name}”`,
    );
    button.click();
    await pause();
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
    if (dialog !== null) {
      await this.#mouseLook(dialog);
    }
  }

  /**
   * A click from a script counts as keyboard input, for the browser and for
   * React Aria, so the button a dialog focuses would show its focus ring.
   * The app's screenshots click with the mouse; this restores that look:
   * focus again without the ring, then a pointer press inside the dialog
   * (inside, so the dialog does not take it for a click outside).
   */
  async #mouseLook(dialog: HTMLElement): Promise<void> {
    const focused = await this.find(() => {
      const active = document.activeElement;
      return active instanceof HTMLElement && dialog.contains(active)
        ? active
        : null;
    }, "the focus in the dialog");
    focused.blur();
    // Without scrolling, as React Aria focused it.
    focused.focus({ focusVisible: false, preventScroll: true });
    for (const type of ["pointerdown", "pointerup"]) {
      dialog.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          pointerType: "mouse",
          isPrimary: true,
        }),
      );
    }
  }

  /** Types into the text field with this label. */
  async fill(key: MessageKey, value: string): Promise<void> {
    const name = this.text(key);
    const input = await this.find(() => {
      const label = Array.from(document.querySelectorAll("label")).find(
        (element) => nameOf(element) === name,
      );
      const target =
        label === undefined ? null : document.getElementById(label.htmlFor);
      return target instanceof HTMLInputElement ? target : null;
    }, `the field “${name}”`);
    // React tracks the value itself; only the native setter reaches it.
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )?.set?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }

  /** Waits for a heading with this text, e.g. in a dialog. */
  async heading(key: MessageKey, within = "body"): Promise<HTMLElement> {
    const name = this.text(key);
    return this.find(
      () =>
        Array.from(
          document.querySelectorAll<HTMLElement>(
            `${within} :is(h1, h2, h3, h4, h5, h6, [role='heading'])`,
          ),
        ).find((element) => nameOf(element) === name),
      `the heading “${name}”`,
    );
  }

  /** Scrolls the details pane until this heading sits below its header. */
  async scrollDetailsTo(key: MessageKey): Promise<void> {
    scrollIntoPane(await this.heading(key, '[data-area="details"]'), 16);
  }
}

const pause = (): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, 50));

/** Scrolls a pane until the element sits `gap` pixels below its header. */
function scrollIntoPane(element: HTMLElement, gap: number): void {
  const pane = element.closest<HTMLElement>("section[data-area]");
  if (pane === null) {
    return;
  }
  const header = pane.firstElementChild?.getBoundingClientRect().height ?? 0;
  pane.scrollTop +=
    element.getBoundingClientRect().top -
    pane.getBoundingClientRect().top -
    header -
    gap;
}
