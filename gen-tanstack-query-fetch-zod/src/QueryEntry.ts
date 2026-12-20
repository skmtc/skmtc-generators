import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toParameterVariable, toStringLiteral } from '@skmtc/lang-typescript'

type QueryEntryArgs = {
  context: GenerateContextType
  name: string
}

/**
 * One query parameter, as key and value pairs for `URLSearchParams`. An array
 * gives the key once for each item (the `form` style with `explode`, the
 * OpenAPI default), and a value that is left out is not sent. The parameter
 * is read outside the callback, so a parameter named `item` reads its own
 * value.
 */
export class QueryEntry extends SnippetBase {
  name: string

  constructor({ context, name }: QueryEntryArgs) {
    super({ context })

    this.name = name
  }

  override toString(): string {
    return `...[${toParameterVariable(this.name)}].flat().flatMap((item) => item === undefined ? [] : [[${
      toStringLiteral(this.name)
    }, String(item)]])`
  }
}
