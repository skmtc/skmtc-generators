import type { Modifiers } from '@skmtc/core/Modifiers'
import type { Stringable } from '@skmtc/core/Stringable'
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
    this.nilable = !modifiers.required || modifiers.nullable === true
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
}

/**
 * How an array or a hash changes between its two forms: each element is
 * changed, when the element has two forms
 * (`items.map { |item| Pet.from_hash(item) }`). An array of strings is
 * the same array in both.
 */
export class RubyDataElements {
  decode: Stringable
  encode: Stringable
  converts: boolean

  constructor(
    { subject, presence, method, elementSubject, element }:
      RubyDataElementsArgs,
  ) {
    this.converts = element.converts

    this.decode = element.converts
      ? new RubyBlockCall({
        subject: subject.json,
        nilable: presence.nilable,
        method,
        parameter: elementSubject.json,
        body: element.decode,
      })
      : subject.json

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
