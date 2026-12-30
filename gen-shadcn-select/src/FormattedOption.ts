import type { GenerateContextType } from '@skmtc/core/generate'
import type { List } from '@skmtc/core/List'
import type { ModuleExport } from '@skmtc/core/ModuleExport'
import { TsSnippet } from '@skmtc/lang-typescript'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type FormattedOptionArgs = {
  context: GenerateContextType
  /** The component of the consumer that renders the option. */
  formatter: ModuleExport
  /** The path from the item to the value that the option shows. */
  accessor: List<string>
  destinationPath: WorkspacePath
}

/** `<Formatter value={item.name} />`: an option that a component of the consumer renders. */
export class FormattedOption extends TsSnippet {
  formatter: ModuleExport
  accessor: List<string>

  constructor({ context, formatter, accessor, destinationPath }: FormattedOptionArgs) {
    super({ context })

    this.formatter = formatter
    this.accessor = accessor

    this.register({
      imports: {
        [formatter.exportPath]: [formatter.exportName]
      },
      destinationPath
    })
  }

  override toString(): string {
    return `<${this.formatter.exportName}
        value={${this.accessor}}
      />`
  }
}
