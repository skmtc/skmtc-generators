import type { GenerateContextType } from '@skmtc/core/generate'
import { SnippetBase } from '@skmtc/core/SnippetBase'

type ColumnHeaderArgs = {
  context: GenerateContextType
  label: string
}

/** The `header` of a column: a function that renders its label. */
export class ColumnHeader extends SnippetBase {
  label: string

  constructor({ context, label }: ColumnHeaderArgs) {
    super({ context })

    this.label = label
  }

  override toString(): string {
    return `({ column }) => <DataTableColumnHeader column={column} title="${this.label}" />`
  }
}
