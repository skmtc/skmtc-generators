import { List } from '@skmtc/core/List'
import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type ListAccessArgs = {
  context: GenerateContextType
  /** The path from the response to its list. */
  key: string[]
}

/** `?.items`: the read of the list, for a response that holds it in a property. */
export class ListAccess extends SnippetBase {
  key: List<string>

  constructor({ context, key }: ListAccessArgs) {
    super({ context })

    // @TODO: This should use safe path keys. IE ensure invalid names are escaped and arrays are handled properly
    this.key = new List(key, '.')
  }

  override toString(): string {
    return `?.${this.key}`
  }
}
