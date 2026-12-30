import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type ParamsParameterArgs = {
  context: GenerateContextType
  /** The type of the required parameters. */
  typeName: string
}

/** `props: OrdersOrderIdTableParams`: the required parameters, in one argument. */
export class ParamsParameter extends SnippetBase {
  typeName: string

  constructor({ context, typeName }: ParamsParameterArgs) {
    super({ context })

    this.typeName = typeName
  }

  override toString(): string {
    return `props: ${this.typeName}`
  }
}
