import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type PathParamsParameterArgs = {
  context: GenerateContextType
  /** The type of the parameters. */
  typeName: string
}

/** `props: OrdersOrderIdTablePathParams`: the path parameters, in one argument. */
export class PathParamsParameter extends SnippetBase {
  typeName: string

  constructor({ context, typeName }: PathParamsParameterArgs) {
    super({ context })

    this.typeName = typeName
  }

  override toString(): string {
    return `props: ${this.typeName}`
  }
}
