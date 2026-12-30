import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Group } from '@skmtc/core/Group'

type PathParamsPatternArgs = {
  context: GenerateContextType
  /** The names of the path parameters, in braces. */
  names: Group<string>
  /** The type of the parameters. */
  typeName: string
}

/** `{cakeId}:CakesTablePathParams`: the path parameters, destructured from one argument. */
export class PathParamsPattern extends SnippetBase {
  names: Group<string>
  typeName: string

  constructor({ context, names, typeName }: PathParamsPatternArgs) {
    super({ context })

    this.names = names
    this.typeName = typeName
  }

  override toString(): string {
    return `${this.names}:${this.typeName}`
  }
}
