import type { ReactNode } from 'react';

export interface Column<Row> {
  key: string;
  header: string;
  cell: (row: Row) => ReactNode;
}

/** Columns with header only, for screens that are not wired to data yet. */
export function headerColumns<Row>(headers: readonly string[]): Column<Row>[] {
  return headers.map((h, i) => ({ key: `${i}-${h}`, header: h, cell: () => null }));
}
