import type { GenerateContextType } from '@skmtc/core/generate'
import { SnippetBase } from '@skmtc/core/SnippetBase'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import { formatKeywords } from './formats.ts'

type ArktypeStringBoundsArgs = {
  context: GenerateContextType
  format: Maybe<string>
  minLength: Maybe<number>
  maxLength: Maybe<number>
}

/**
 * A string's keyword (`string`, or the keyword of its format) with its
 * lengths, in arktype string syntax: `1 <= string.email <= 20`.
 */
export class ArktypeStringBounds extends SnippetBase {
  keyword: string
  minLength: Maybe<number>
  maxLength: Maybe<number>

  constructor({ context, format, minLength, maxLength }: ArktypeStringBoundsArgs) {
    super({ context })

    // A format arktype has no keyword for stays a plain string.
    this.keyword = format.map(format => formatKeywords.get(format) ?? nothing).valueOr('string')
    this.minLength = minLength
    this.maxLength = maxLength
  }

  override toString(): string {
    const { keyword, minLength, maxLength } = this

    // A suffix binds after a bound: `string <= 20[]` is an array of strings
    // of at most 20, so a parent adds `[]` with no parentheses.
    const both = minLength.map(min => maxLength.map(max => `${min} <= ${keyword} <= ${max}`))
    const lower = minLength.map(min => `${keyword} >= ${min}`)
    const upper = maxLength.map(max => `${keyword} <= ${max}`)

    return both.or(lower).or(upper).valueOr(keyword)
  }
}
