import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import { List } from '@skmtc/lang-typescript'
import type { Stringable } from '@skmtc/core/Stringable'
import { HeaderEntry } from './HeaderEntry.ts'

type FetchHeadersArgs = {
  context: GenerateContextType
  names: string[]
  /** A request with a JSON body says so in `Content-Type`. */
  hasBody: boolean
}

/**
 * The `headers` of a request: `Content-Type` for a JSON body, then the
 * operation's header parameters. A request with neither has no `headers`.
 */
export class FetchHeaders extends SnippetBase {
  entries: List<Stringable[], ', ', 'none'>

  constructor({ context, names, hasBody }: FetchHeadersArgs) {
    super({ context })

    this.entries = new List(
      [hasBody ? "'Content-Type': 'application/json'" : undefined, ...names.map(name => new HeaderEntry({ context, name }))],
      { separator: ', ', bookends: 'none', skipEmpty: true }
    )
  }

  override toString(): string {
    return this.entries.values.length === 0 ? '' : `\n        headers: { ${this.entries} },`
  }
}
