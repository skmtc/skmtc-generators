import type { GenerateContextType } from '@skmtc/core/generate'
import type { List } from '@skmtc/core/List'
import { SnippetBase } from '@skmtc/core/SnippetBase'

type InputOptionArgs = {
  context: GenerateContextType
  /** The path from the item to the value that the option shows. */
  accessor: List<string>
}

/** `{item.name}`: an option that shows a value of the item as it is. */
export class InputOption extends SnippetBase {
  accessor: List<string>

  constructor({ context, accessor }: InputOptionArgs) {
    super({ context })

    this.accessor = accessor
  }

  override toString(): string {
    return `{${this.accessor}}`
  }
}
