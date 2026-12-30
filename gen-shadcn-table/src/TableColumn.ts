import type { GenerateContextType } from '@skmtc/core/generate'
import type { ModuleExport } from '@skmtc/core/ModuleExport'
import { List } from '@skmtc/core/List'
import type { Maybe } from '@skmtc/core/Nothing'
import { toStringLiteral } from '@skmtc/lang-typescript'
import { Column } from './Column.ts'
import { ColumnHeader } from './ColumnHeader.ts'
import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ConstructorArgs = {
  context: GenerateContextType
  /** The component of the consumer that renders the cell. */
  formatter: Maybe<ModuleExport>
  destinationPath: WorkspacePath
  accessorPath: string[]
  label: string
  /** The name of the column helper of the file. */
  helperName: string
}

/** `columnHelper.accessor('name', { header: … })`: one column of the table. */
export class TableColumn extends SnippetBase {
  helperName: string
  name: string
  properties: List

  constructor({
    context,
    destinationPath,
    accessorPath,
    label,
    helperName,
    formatter
  }: ConstructorArgs) {
    super({ context })

    this.helperName = helperName
    this.name = accessorPath.map(path => `${path}`).join('.')

    this.properties = new List<List>([
      new List(['header', new ColumnHeader({ context, label })], ': '),
      // With no formatter there is no `cell`: TanStack renders the value as it is.
      formatter.map(
        module => new List(['cell', new Column({ context, formatter: module, destinationPath })], ': ')
      )
    ])
  }

  override toString(): string {
    return `${this.helperName}.accessor(${toStringLiteral(this.name)}, {${this.properties}})`
  }
}
