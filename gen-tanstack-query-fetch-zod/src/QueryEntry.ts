import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toParameterVariable, toStringLiteral } from '@skmtc/lang-typescript'

type QueryEntryArgs = {
  context: GenerateContextType
  name: string
}

/**
 * One query parameter, appended to `search`. An array gives the key once for
 * each item (the `form` style with `explode`, the OpenAPI default), and a
 * value that is left out is not sent.
 */
export class QueryEntry extends SnippetBase {
  name: string

  constructor({ context, name }: QueryEntryArgs) {
    super({ context })

    this.name = name
  }

  override toString(): string {
    return `for (const item of [${toParameterVariable(this.name)}].flat()) {
        if (item !== undefined) search.append(${toStringLiteral(this.name)}, String(item))
      }`
  }
}
