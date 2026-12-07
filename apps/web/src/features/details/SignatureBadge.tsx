// SPDX-License-Identifier: Apache-2.0
/** Signature badge of a certificate or CSR (mockup 04, S-04-13). */
import type { ObjectId, Snapshot } from "@pki-inspector/core";
import { StatusMark } from "../../components/status/StatusMark.tsx";
import { useT } from "../../i18n/useT.ts";
import { signatureState } from "../analysis/graphInfo.ts";

export function SignatureBadge({
  snapshot,
  id,
}: {
  readonly snapshot: Snapshot;
  readonly id: ObjectId;
}) {
  const t = useT();
  switch (signatureState(snapshot, id)) {
    case "valid":
      return (
        <StatusMark
          state="ok"
          variant="badge"
          label={t("details.signatureValid")}
        />
      );
    case "invalid":
      return (
        <StatusMark
          state="error"
          variant="badge"
          label={t("details.signatureInvalid")}
        />
      );
    case "unsupported":
      return (
        <StatusMark
          state="unverifiable"
          variant="badge"
          label={t("details.signatureUnsupported")}
        />
      );
    case "issuer-missing":
      return (
        <StatusMark
          state="unverifiable"
          variant="badge"
          label={t("details.signatureIssuerMissing")}
        />
      );
    case null:
      return null;
  }
}
