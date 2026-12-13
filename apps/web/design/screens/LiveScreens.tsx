// SPDX-License-Identifier: Apache-2.0
/**
 * Live screens 12–18: views added after the mockups, from S6 on, shown with
 * the real app (see live/LiveScreen.tsx). Every input is test material from
 * the corpus.
 */
import type { ReactNode } from "react";
import ecP256Chain from "../../../../corpus/algorithms/ec-p256/chain.pem?raw";
import mlDsaChainA from "../../../../corpus/algorithms/ml-dsa-mixed/chain-a.pem?raw";
import mlDsaChainB from "../../../../corpus/algorithms/ml-dsa-mixed/chain-b.pem?raw";
import precautionaryChain from "../../../../corpus/algorithms/precautionary/chain.pem?raw";
import precautionaryEd25519 from "../../../../corpus/algorithms/precautionary/ed25519.pem?raw";
import precautionaryRsa from "../../../../corpus/algorithms/precautionary/rsa.pem?raw";
import mismatchChain from "../../../../corpus/broken/csr-mismatch/chain.pem?raw";
import mismatchKey from "../../../../corpus/broken/csr-mismatch/key.pem?raw";
import { FramedPage } from "../../src/features/startup/FramedPage.tsx";
import { InsecureContextPage } from "../../src/features/startup/InsecureContextPage.tsx";
import { LiveScreen, type LiveSetup } from "../live/LiveScreen.tsx";
import styles from "../live/LiveScreen.module.css";

/** A start page needs no engine; it is ready at once. */
function StaticPage({ children }: { readonly children: ReactNode }) {
  return (
    <div className={styles.live} data-live="ready">
      {children}
    </div>
  );
}

/* --------------------------------------------- 12 OpenSSL hint (S-06-17) */

const opensslHint: LiveSetup = {
  async prepare(live) {
    await live.press("serverChain.toggle");
    await live.fill("serverChain.host", "intranet.example.org");
  },
};

export function OpensslHintScreen() {
  return <LiveScreen setup={opensslHint} />;
}

/* -------------------------------------------- 13 Extract CSR (S-07, S-09) */

const csrSigned: LiveSetup = {
  inputs: [
    { name: "chain.pem", text: mismatchChain },
    { name: "key.pem", text: mismatchKey },
  ],
  async prepare(live) {
    live.select(live.certificate("mismatch.example.test"));
    await live.press("csr.extract");
    await live.heading("csr.request");
  },
};

export function CsrSignedScreen() {
  return <LiveScreen setup={csrSigned} />;
}

const csrConfig: LiveSetup = {
  inputs: [{ name: "chain.pem", text: ecP256Chain }],
  async prepare(live) {
    live.select(live.certificate("Algorithms EC-P256 Intermediate"));
    await live.press("csr.extract");
    await live.heading("csr.configuration");
    await live.heading("csr.algorithm.heading");
  },
};

export function CsrConfigScreen() {
  return <LiveScreen setup={csrConfig} />;
}

/* ---------------------- 14 Findings with source links (S-09-5, S-09-11) */

const findingSources: LiveSetup = {
  inputs: [
    { name: "chain.pem", text: precautionaryChain },
    { name: "ed25519.pem", text: precautionaryEd25519 },
    { name: "rsa.pem", text: precautionaryRsa },
  ],
  precautionary: true,
  async prepare(live) {
    await live.openFinding(
      "ALG.KEY_UNDER_SUSPICION",
      live.certificate("p256.precautionary.example.test"),
    );
  },
};

export function FindingSourcesScreen() {
  return <LiveScreen setup={findingSources} />;
}

/* ------------------------------------------ 15 Algorithm marks (S-09-8) */

const algorithmMarks: LiveSetup = {
  inputs: [{ name: "chain.pem", text: ecP256Chain }],
  precautionary: true,
  async prepare(live) {
    live.select(live.certificate("Algorithms EC-P256 Intermediate"));
    await live.scrollDetailsTo("details.publicKey");
  },
};

export function AlgorithmMarksScreen() {
  return <LiveScreen setup={algorithmMarks} />;
}

/* --------------------------------------- 16 ML-DSA and mixed chain (S10) */

const mlDsa: LiveSetup = {
  inputs: [
    { name: "chain-a.pem", text: mlDsaChainA },
    { name: "chain-b.pem", text: mlDsaChainB },
  ],
  async prepare(live) {
    live.select(live.certificate("ml-dsa.mixed.example.test"));
    await live.scrollDetailsTo("details.publicKey");
  },
};

export function MlDsaScreen() {
  return <LiveScreen setup={mlDsa} />;
}

/* --------------------------------------------- 17 Start pages (S-08-4) */

export function FramedScreen() {
  return (
    <StaticPage>
      <FramedPage href="https://c0ball.github.io/pki-inspector/" />
    </StaticPage>
  );
}

export function InsecureContextScreen() {
  return (
    <StaticPage>
      <InsecureContextPage />
    </StaticPage>
  );
}

/* ------------------------------------------------ 18 About (S-01-19) */

const about: LiveSetup = {
  async prepare(live) {
    await live.press("about.open");
    await live.heading("about.title");
  },
};

export function AboutScreen() {
  return <LiveScreen setup={about} />;
}
