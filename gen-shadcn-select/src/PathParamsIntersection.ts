import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type PathParamsIntersectionArgs = {
  context: GenerateContextType
  /** The type of the path parameters. */
  typeName: string
}

/** ` & OrdersOrderIdSelectPathParams`: the path parameters, added to the props of the field. */
export class PathParamsIntersection extends SnippetBase {
  typeName: string

  constructor({ context, typeName }: PathParamsIntersectionArgs) {
    super({ context })

    this.typeName = typeName
  }

  override toString(): string {
    return ` & ${this.typeName}`
  }
}
