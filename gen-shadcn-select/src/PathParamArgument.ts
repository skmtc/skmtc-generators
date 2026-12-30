import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import { handleKey, handlePropertyName } from '@skmtc/lang-typescript'

type PathParamArgumentArgs = {
  context: GenerateContextType
  /** The name of the path parameter, as the document has it. */
  name: string
}

/** `x: props.x`, or `'x-y': props['x-y']`: one path parameter, read off `props`. */
export class PathParamArgument extends SnippetBase {
  name: string

  constructor({ context, name }: PathParamArgumentArgs) {
    super({ context })

    this.name = name
  }

  override toString(): string {
    return `${handleKey(this.name)}: ${handlePropertyName(this.name, 'props')}`
  }
}
