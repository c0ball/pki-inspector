// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from "react";
import styles from "./Table.module.css";

export interface Column<Row> {
  readonly id: string;
  readonly header: ReactNode;
  readonly cell: (row: Row) => ReactNode;
  /** Numbers and codes align at the end. */
  readonly align?: "start" | "end";
  /** Row header for screen readers; usually the first column. */
  readonly rowHeader?: boolean;
}

interface TableProps<Row> {
  readonly caption: string;
  readonly columns: readonly Column<Row>[];
  readonly rows: readonly Row[];
  readonly rowKey: (row: Row) => string;
  /** Visually hide the caption when a pane title already names the table. */
  readonly hideCaption?: boolean;
}

/**
 * A plain data table, e.g. the CSR comparison. Semantic HTML: rows are read,
 * not selected; interactive lists use ObjectList instead.
 */
export function Table<Row>({
  caption,
  columns,
  rows,
  rowKey,
  hideCaption = false,
}: TableProps<Row>) {
  return (
    <table className={styles.table}>
      <caption className={hideCaption ? styles.hiddenCaption : styles.caption}>
        {caption}
      </caption>
      <thead>
        <tr>
          {columns.map((column) => (
            <th
              key={column.id}
              scope="col"
              data-align={column.align ?? "start"}
            >
              {column.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={rowKey(row)}>
            {columns.map((column) =>
              column.rowHeader === true ? (
                <th
                  key={column.id}
                  scope="row"
                  data-align={column.align ?? "start"}
                >
                  {column.cell(row)}
                </th>
              ) : (
                <td key={column.id} data-align={column.align ?? "start"}>
                  {column.cell(row)}
                </td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
