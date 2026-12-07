// SPDX-License-Identifier: Apache-2.0
import {
  RoleIcon,
  roleLabelKey,
  type Role,
} from "../../src/components/icons/RoleIcon.tsx";
import { StatusMark } from "../../src/components/status/StatusMark.tsx";
import { statusStates } from "../../src/components/status/status.ts";
import { useT } from "../../src/i18n/useT.ts";
import styles from "./pages.module.css";

const roles: readonly Role[] = [
  "root",
  "intermediate",
  "leaf",
  "csr",
  "key",
  "placeholder",
];

export function StatusPage() {
  const t = useT();
  return (
    <div className={styles.stack}>
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Status states</h2>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">State</th>
              <th scope="col">Inline</th>
              <th scope="col">Badge</th>
              <th scope="col">Symbol</th>
            </tr>
          </thead>
          <tbody>
            {statusStates.map((state) => (
              <tr key={state}>
                <th scope="row">
                  <code className={styles.tokenName}>{state}</code>
                </th>
                <td>
                  <StatusMark state={state} />
                </td>
                <td>
                  <StatusMark state={state} variant="badge" />
                </td>
                <td>
                  <StatusMark state={state} variant="symbol" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Roles</h2>
        <ul className={styles.roles}>
          {roles.map((role) => (
            <li key={role} className={styles.role}>
              <span className={styles.roleLarge}>
                <RoleIcon role={role} decorative />
              </span>
              <RoleIcon role={role} decorative />
              <span>{t(roleLabelKey(role))}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
