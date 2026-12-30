import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type ParamsIntersectionArgs = {
  context: GenerateContextType
  /** The type of the required parameters. */
  typeName: string
}

/** ` & OrdersOrderIdSelectParams`: the required parameters, added to the props of the field. */
export class ParamsIntersection extends SnippetBase {
  typeName: string

  constructor({ context, typeName }: ParamsIntersectionArgs) {
    super({ context })

    this.typeName = typeName
  }

  override toString(): string {
    return ` & ${this.typeName}`
  }
}
