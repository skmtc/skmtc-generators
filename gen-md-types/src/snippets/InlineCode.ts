import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type InlineCodeArgs = {
  context: GenerateContextType
  value: string
}

/** A value as Markdown inline code, e.g. `` `active` ``. */
export class InlineCode extends SnippetBase {
  value: string

  constructor({ context, value }: InlineCodeArgs) {
    super({ context })

    this.value = value
  }

  override toString(): string {
    return `\`${this.value}\``
  }
}

type ValueCodeArgs = {
  context: GenerateContextType
  value: unknown
}

/**
 * A value from the document, such as an enum value or a default, as inline
 * code: a string as it is (`` `active` ``), and any other value as JSON
 * (`` `1` ``, `` `true` ``, `` `{"a":1}` ``). JSON writes a number, a boolean
 * and `null` as `String()` does, so only a string needs its own case.
 */
export class ValueCode extends InlineCode {
  constructor({ context, value }: ValueCodeArgs) {
    super({ context, value: typeof value === 'string' ? value : JSON.stringify(value) })
  }
}
