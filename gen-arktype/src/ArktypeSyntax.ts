import type { GenerateContextType } from '@skmtc/core/generate'
import { SnippetBase } from '@skmtc/core/SnippetBase'

type ArktypeSyntaxArgs = {
  context: GenerateContextType
  /** The string syntax, modifiers included. */
  text: string
}

/**
 * A value spelled in arktype's string syntax, as a string literal:
 * `"string | null"`.
 *
 * A value that string syntax cannot spell has none, so each value holds a
 * `Maybe` of it. A parent that is spelled from its children reads `text`, or
 * `atomic` where a suffix follows.
 */
export class ArktypeSyntax extends SnippetBase {
  text: string
  /**
   * The text in parentheses when a suffix would otherwise bind wrong:
   * `string | null` becomes `(string | null)`, so that `[]` applies to the
   * union rather than to its last member.
   */
  atomic: string

  constructor({ context, text }: ArktypeSyntaxArgs) {
    super({ context })

    this.text = text
    this.atomic = text.includes(' | ') ? `(${text})` : text
  }

  override toString(): string {
    return JSON.stringify(this.text)
  }
}
