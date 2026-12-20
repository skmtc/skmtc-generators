import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Group } from '@skmtc/core/Group'
import type { QueryEntry } from './QueryEntry.ts'

type FetchQueryArgs = {
  context: GenerateContextType
  /** The query parameters, as key and value pairs. At least one is present. */
  params: Group<QueryEntry>
}

/**
 * The query of a request's URL, after its path. It declares no variable: the
 * hook's parameters are variables in the same function, and a parameter
 * named like one (`query`, `search`) would be read before it is declared.
 * When every parameter is left out, the URL ends with `?`.
 */
export class FetchQuery extends SnippetBase {
  params: Group<QueryEntry>

  constructor({ context, params }: FetchQueryArgs) {
    super({ context })

    this.params = params
  }

  override toString(): string {
    return `?\${new URLSearchParams(${this.params})}`
  }
}
