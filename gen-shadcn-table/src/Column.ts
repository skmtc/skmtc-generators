import type { GenerateContextType } from '@skmtc/core/generate'
import type { ModuleExport } from '@skmtc/core/ModuleExport'
import { TsSnippet } from '@skmtc/lang-typescript'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type TableColumnProps = {
  context: GenerateContextType
  formatter: ModuleExport
  destinationPath: WorkspacePath
}

/** The `cell` of a column: a function that renders the value with a component of the consumer. */
export class Column extends TsSnippet {
  formatter: ModuleExport
  constructor({ context, formatter, destinationPath }: TableColumnProps) {
    super({ context })

    this.formatter = formatter

    this.register({
      imports: {
        [formatter.exportPath]: [formatter.exportName]
      },
      destinationPath
    })
    // TODO: Create helper function to safely serialize the accessor path
  }

  override toString(): string {
    return `({cell}) => <${this.formatter.exportName}
      value={cell.getValue()}
    />`
  }
}
