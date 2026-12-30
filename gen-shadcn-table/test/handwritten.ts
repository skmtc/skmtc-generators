/**
 * The files a project writes by hand beside the generated tables, as source
 * text, keyed by their path under the project. The typecheck test writes them
 * next to a run's artifacts.
 *
 * They take the props of the data table guide of shadcn
 * (https://ui.shadcn.com/docs/components/data-table), which the project
 * copies, and render nothing. `DataTable` takes `ColumnForRow<T>[]`, which
 * is looser than the guide's `ColumnDef<TData, TValue>[]`: it also accepts
 * columns of different value types, which the guide's signature rejects.
 */
export const dataTable: Record<string, string> = {
  'src/components/data-table/data-table.tsx': `import type { ReactNode } from 'react'
import type { ColumnDef } from '@tanstack/react-table'

/** A column of any one property of the row. */
type ColumnForRow<T> = { [K in keyof T]-?: ColumnDef<T, T[K]> }[keyof T]

export const DataTable = <T,>(_props: { columns: ColumnForRow<T>[]; data: T[] }): ReactNode => null
`,
  'src/components/data-table/data-table-column-header.tsx': `import type { ReactNode } from 'react'
import type { Column } from '@tanstack/react-table'

export const DataTableColumnHeader = <T, V>(_props: { column: Column<T, V>; title: string }): ReactNode => null
`
}
