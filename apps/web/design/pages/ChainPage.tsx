// SPDX-License-Identifier: Apache-2.0
/**
 * The chain as a typographic spine (E19, S-05): nodes, edges, the boxes
 * beside the spine and a missing issuer. Data is invented; the app's chain
 * pane builds the same parts from the graph.
 */
import { ArrowDownIcon, ArrowUpIcon } from "@phosphor-icons/react";
import { useState } from "react";
import {
  Spine,
  SpineAside,
  SpineAsideObject,
  SpineEdge,
  SpineNode,
  SpineUrl,
} from "../../src/components/chain/Spine.tsx";
import { RoleIcon } from "../../src/components/icons/RoleIcon.tsx";
import { StatusMark } from "../../src/components/status/StatusMark.tsx";
import chain from "../../src/features/chain/ChainPanel.module.css";
import { Demo } from "./Demo.tsx";
import styles from "./pages.module.css";

export function ChainPage() {
  const [selected, setSelected] = useState("leaf");
  const node = (id: string) => ({
    selected: selected === id,
    onSelect: () => {
      setSelected(id);
    },
  });
  return (
    <div className={styles.stack}>
      <Demo
        title="Path from root to leaf"
        note="One continuous line; the leaf gets the largest name. Each edge says whether the signature fits. Arrow up and down move along the nodes; objects with the same key sit in a box beside the spine."
        wide
      >
        <Spine label="Chain of api.example.com">
          <SpineNode
            marker="ok"
            lineAbove="none"
            name="Example Corp Root CA R1"
            meta="Root, RSA 4096, self-signed, valid until 9 Mar 2041"
            {...node("root")}
          />
          <SpineEdge>
            <StatusMark state="ok" label="Signature valid" />
          </SpineEdge>
          <SpineNode
            marker="ok"
            name="Example Corp Issuing CA 2"
            meta={
              <>
                <span>Intermediate, EC P-256, valid until 14 Mar 2031</span>
                <StatusMark
                  state="warning"
                  label="Chrome distrust from 15 Mar 2027"
                  variant="symbol"
                />
              </>
            }
            {...node("ca")}
          />
          <SpineEdge>
            <span className={chain.marks}>
              <StatusMark state="ok" label="Signature valid" />
              <StatusMark state="info" label="Key ID not given" />
            </span>
          </SpineEdge>
          <SpineNode
            marker="expiring"
            emphasis="leaf"
            lineBelow="none"
            name="api.example.com"
            meta="Leaf, EC P-256, expires in 12 days"
            {...node("leaf")}
            aside={
              <SpineAside label="same key">
                <SpineAsideObject {...node("csr")}>
                  <RoleIcon role="csr" decorative />
                  <span>api.example.com</span>
                </SpineAsideObject>
                <SpineAsideObject {...node("key")}>
                  <RoleIcon role="key" decorative />
                  <span>Private key</span>
                </SpineAsideObject>
              </SpineAside>
            }
          />
        </Spine>
      </Demo>

      <Demo
        title="Markers"
        note="Valid, expiring within 30 days, expired or not yet valid, not checkable, and a missing issuer."
        wide
      >
        <Spine label="Markers">
          <SpineNode
            marker="ok"
            lineAbove="none"
            lineBelow="none"
            name="Valid"
            meta="Intermediate, EC P-384, valid until 14 Mar 2031"
          />
          <SpineNode
            marker="expiring"
            lineAbove="none"
            lineBelow="none"
            name="Expiring"
            meta="Leaf, EC P-256, expires in 12 days"
          />
          <SpineNode
            marker="expired"
            lineAbove="none"
            lineBelow="none"
            name="Expired"
            meta="Leaf, RSA 2048, expired 3 days ago"
          />
          <SpineNode
            marker="unverifiable"
            lineAbove="none"
            lineBelow="none"
            name="Not checkable"
            meta="Intermediate, signature not checkable, issuer missing"
          />
          <SpineNode
            marker="placeholder"
            emphasis="placeholder"
            lineAbove="none"
            lineBelow="none"
            name="Missing issuer"
            meta={<StatusMark state="placeholder" label="Missing" />}
          />
        </Spine>
      </Demo>

      <Demo
        title="Missing issuer"
        note="Not selectable; the line to it is dashed. Key ID and AIA say where to look for it."
        wide
      >
        <Spine label="Chain of shop.example.org">
          <SpineNode
            marker="placeholder"
            emphasis="placeholder"
            lineAbove="none"
            lineBelow="dashed"
            name="Example Trust E7"
            meta={
              <>
                <StatusMark state="placeholder" label="Missing" />
                <span>Not in the inventory.</span>
                <span>
                  Issuer named in AIA:{" "}
                  <SpineUrl>http://e7.i.example.net/</SpineUrl>
                </span>
              </>
            }
          />
          <SpineEdge line="dashed">
            <StatusMark
              state="unverifiable"
              label="Signature not checkable, issuer missing"
            />
          </SpineEdge>
          <SpineNode
            marker="ok"
            emphasis="leaf"
            lineBelow="none"
            name="shop.example.org"
            meta="Leaf, EC P-256, valid until 2 Feb 2027"
            {...node("shop")}
          />
        </Spine>
      </Demo>

      <Demo
        title="Second path and rejected issuer"
        note="A second path runs as a compact spine in a box beside the node it shares. A candidate whose signature does not fit sits in a red box."
        wide
      >
        <Spine label="Chain of www.example.com">
          <SpineNode
            marker="ok"
            lineAbove="none"
            name="Example Root X2"
            meta="Root, EC P-384, self-signed, valid until 17 Sep 2040"
            {...node("x2")}
            aside={
              <SpineAside label="Path 2">
                <span className={chain.note}>
                  <ArrowUpIcon aria-hidden />
                  joins at Example Root X2
                </span>
                <Spine size="compact" label="Path 2">
                  <SpineNode
                    marker="ok"
                    lineAbove="none"
                    lineBelow="none"
                    name="Example Root X1"
                    meta="valid until 4 Jun 2035"
                    {...node("x1")}
                  />
                </Spine>
                <span className={chain.note}>
                  <ArrowDownIcon aria-hidden />
                  also issues Example Root X2
                </span>
              </SpineAside>
            }
          />
          <SpineEdge>
            <StatusMark state="ok" label="Signature valid" />
          </SpineEdge>
          <SpineNode
            marker="ok"
            emphasis="leaf"
            lineBelow="none"
            name="www.example.com"
            meta="Leaf, EC P-256, valid until 30 Apr 2027"
            {...node("www")}
            aside={
              <SpineAside tone="error">
                <SpineAsideObject {...node("old")}>
                  <RoleIcon role="intermediate" decorative />
                  <span>Example Issuing CA 1</span>
                </SpineAsideObject>
                <StatusMark state="error" label="Signature does not match" />
              </SpineAside>
            }
          />
        </Spine>
      </Demo>

      <Demo
        title="Narrow pane"
        note="Below 34rem the boxes move under their node."
      >
        <div className={styles.inspectorStage}>
          <Spine label="Chain of api.example.com, narrow">
            <SpineNode
              marker="ok"
              lineAbove="none"
              name="Example Corp Issuing CA 2"
              meta="Intermediate, EC P-256, valid until 14 Mar 2031"
              {...node("ca")}
            />
            <SpineEdge>
              <StatusMark state="ok" label="Signature valid" />
            </SpineEdge>
            <SpineNode
              marker="expiring"
              emphasis="leaf"
              lineBelow="none"
              name="api.example.com"
              meta="Leaf, EC P-256, expires in 12 days"
              {...node("leaf")}
              aside={
                <SpineAside label="same key">
                  <SpineAsideObject {...node("key")}>
                    <RoleIcon role="key" decorative />
                    <span>Private key</span>
                  </SpineAsideObject>
                </SpineAside>
              }
            />
          </Spine>
        </div>
      </Demo>
    </div>
  );
}
