// SPDX-License-Identifier: Apache-2.0
/**
 * Live screens: the real app with the real engine, fed with corpus files and
 * brought into one state. Unlike the mockups 01–11, which show what was
 * designed, they show what ships, and change with the app.
 *
 * The engine runs on the page (createInMemoryClient), never in a worker, so
 * the gallery needs no worker build. All inputs are test material from the
 * corpus.
 */
import { useLayoutEffect, useState } from "react";
import { App } from "../../src/app/App.tsx";
import { useInputNotices } from "../../src/features/input/inputActions.ts";
import { useDetailsView } from "../../src/state/detailsView.ts";
import { replaceClient, useEngine } from "../../src/state/engine.ts";
import { useFindingFocus } from "../../src/state/findingFocus.ts";
import { usePreferences } from "../../src/state/preferences.ts";
import { useSelection } from "../../src/state/selection.ts";
import { createInMemoryClient } from "../../src/worker/inMemoryClient.ts";
import { Live, Superseded } from "./live.ts";
import styles from "./LiveScreen.module.css";

/** The check time of every live screen, as in the app's screenshot tests. */
export const CHECK_TIME = "2027-06-15T10:00:00.000Z";

export interface LiveInput {
  /** The file name the app shows. */
  readonly name: string;
  readonly text: string;
}

export interface LiveSetup {
  readonly inputs?: readonly LiveInput[];
  /** The precautionary checks switch (S-09-7); off by default. */
  readonly precautionary?: boolean;
  /** Brings the app into the state to show, once the inputs are analysed. */
  readonly prepare?: (live: Live) => Promise<void>;
}

/** Bumped by every start and stop, so only the newest preparation acts. */
let generation = 0;

/** Empties every store the app keeps, and installs a fresh engine. */
function reset(setup: LiveSetup): void {
  replaceClient(createInMemoryClient());
  useSelection.setState({ selected: null });
  useDetailsView.setState({ tab: "details", kind: null });
  useFindingFocus.setState({ request: null });
  useInputNotices.setState({ notices: [] });
  usePreferences.setState({ precautionary: setup.precautionary ?? false });
}

async function prepare(setup: LiveSetup, live: Live): Promise<void> {
  const engine = useEngine.getState();
  await live.step(() => engine.setValidationTime(CHECK_TIME));
  const inputs = setup.inputs ?? [];
  if (inputs.length > 0) {
    await live.step(() =>
      engine.addInputs(
        inputs.map((input) => ({
          kind: "file" as const,
          file: new File([input.text], input.name),
        })),
      ),
    );
  }
  // The app hands the precautionary switch to the engine by itself.
  await live.until(() => {
    const state = useEngine.getState();
    return (
      !state.busy &&
      state.snapshot.precautionary === (setup.precautionary ?? false)
    );
  }, "the analysis");
  await setup.prepare?.(live);
}

/**
 * The app in the state `setup` describes. `data-live="ready"` marks the end
 * of the preparation, for the screenshot tests.
 */
export function LiveScreen({ setup }: { readonly setup: LiveSetup }) {
  const [started, setStarted] = useState(false);
  const [ready, setReady] = useState(false);

  // Before the app mounts, so it never starts a worker of its own.
  useLayoutEffect(() => {
    generation += 1;
    const own = generation;
    const live = new Live(() => own === generation);
    reset(setup);
    setStarted(true);
    setReady(false);
    prepare(setup, live).then(
      () => {
        if (own === generation) {
          setReady(true);
        }
      },
      (error: unknown) => {
        if (!(error instanceof Superseded)) {
          console.error("Live screen preparation failed", error);
        }
      },
    );
    return () => {
      generation += 1;
    };
  }, [setup]);

  return (
    <div className={styles.live} data-live={ready ? "ready" : "preparing"}>
      {started && <App />}
    </div>
  );
}
