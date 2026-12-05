import type { ReactNode } from 'react';
import type { Column } from './columns';


export function DataTable<Row extends { id: string }>({
  columns,
  rows,
  empty,
  selectable = false,
  onRowClick,
}: {
  columns: readonly Column<Row>[];
  rows: readonly Row[];
  empty: ReactNode;
  selectable?: boolean;
  onRowClick?: (row: Row) => void;
}) {
  return (
    <div className="overflow-hidden rounded-xl border-2 border-primary/30 bg-background">
      <div className="overflow-x-auto">
        <table className="w-full min-w-max border-separate border-spacing-1 text-sm">
          <thead>
            <tr>
              {selectable ? (
                <th className="w-8">
                  <input type="checkbox" aria-label="select all" className="size-4 accent-primary" />
                </th>
              ) : null}
              {columns.map((c) => (
                <th key={c.key} className="whitespace-nowrap rounded-md bg-sidebar px-3 py-1.5 text-xs font-semibold text-white">
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className={onRowClick ? 'cursor-pointer hover:bg-muted/50' : 'hover:bg-muted/50'} onClick={onRowClick ? () => onRowClick(row) : undefined}>
                {selectable ? (
                  <td className="text-center">
                    <input type="checkbox" className="size-4 accent-primary" onClick={(e) => e.stopPropagation()} />
                  </td>
                ) : null}
                {columns.map((c) => (
                  <td key={c.key} className="px-3 py-2">
                    {c.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 0 ? <div className="px-4 py-12 text-center text-lg font-medium">{empty}</div> : null}
    </div>
  );
}
