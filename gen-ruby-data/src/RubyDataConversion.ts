import type { Modifiers } from '@skmtc/core/Modifiers'
import type { Maybe } from '@skmtc/core/Nothing'
import type { Stringable } from '@skmtc/core/Stringable'
import { RubyFallback } from '@skmtc/lang-ruby/RubyControl'
import { RubyBlockCall } from '@skmtc/lang-ruby/RubyExpression'
import type { RubyDataSubject } from './base.ts'

/**
 * What every schema gives where a value is written: the YARD type from
 * `toString()`, and the two expressions that change the value between
 * its JSON form and its Ruby form.
 *
 * `converts` says whether the two forms differ. A string is the same
 * value in both, and `decode` and `encode` are then the subject itself.
 */
export type RubyDataValue = {
  decode: Stringable
  encode: Stringable
  converts: boolean
  toString(): string
}

/**
 * Whether a value can be `nil`: a property that can be absent, or one
 * that can be `null`. Ruby reads both as `nil`.
 */
export class RubyDataPresence {
  nilable: boolean

  constructor(modifiers: Modifiers) {
    this.nilable = !modifiers.required || modifiers.nullable
  }
}

type RubyDataElementsArgs = {
  /** The two expressions that hold the array or the hash. */
  subject: RubyDataSubject
  presence: RubyDataPresence
  /** The method that gives each element to the block: `map`, `transform_values`. */
  method: string
  /** The two expressions that hold one element in the block. */
  elementSubject: RubyDataSubject
  element: RubyDataValue
  /**
   * The empty value that stands in for a JSON value of `null`, when the
   * document says that the value is always there: `[]`, `{}`. With
   * `nothing`, the JSON value is read as it is.
   */
  empty: Maybe<Stringable>
}

/**
 * How an array or a hash changes between its two forms: each element is
 * changed, when the element has two forms
 * (`items.map { |item| Pet.from_hash(item) }`). An array of strings is
 * the same array in both.
 *
 * A server can send `null` for an array that the document requires. It
 * is read as the empty value (`hash["items"] || []`), so `from_hash`
 * does not fail on it.
 */
export class RubyDataElements {
  decode: Stringable
  encode: Stringable
  converts: boolean

  constructor(
    { subject, presence, method, elementSubject, element, empty }:
      RubyDataElementsArgs,
  ) {
    this.converts = element.converts

    const json = presence.nilable ? subject.json : empty
      .map((fallback) => new RubyFallback({ subject: subject.json, fallback }))
      .valueOr(subject.json)

    this.decode = element.converts
      ? new RubyBlockCall({
        subject: json,
        nilable: presence.nilable,
        method,
        parameter: elementSubject.json,
        body: element.decode,
      })
      : json

    this.encode = element.converts
      ? new RubyBlockCall({
        subject: subject.ruby,
        nilable: presence.nilable,
        method,
        parameter: elementSubject.ruby,
        body: element.encode,
      })
      : subject.ruby
  }
}
