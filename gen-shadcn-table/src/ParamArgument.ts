import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import { handleKey, handlePropertyName } from '@skmtc/lang-typescript'

type ParamArgumentArgs = {
  context: GenerateContextType
  /** The name of the parameter, as the document has it. */
  name: string
}

/** `x: props.x`, or `'x-y': props['x-y']`: one required parameter, read off `props`. */
export class ParamArgument extends SnippetBase {
  name: string

  constructor({ context, name }: ParamArgumentArgs) {
    super({ context })

    this.name = name
  }

  override toString(): string {
    return `${handleKey(this.name)}: ${handlePropertyName(this.name, 'props')}`
  }
}
