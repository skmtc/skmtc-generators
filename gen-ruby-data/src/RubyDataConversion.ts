import type { Stringable } from '@skmtc/core/dsl'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { RubyReceiver } from '@skmtc/lang-ruby/RubyReceiver'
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

/** The end of a YARD type: `, nil` for a value that can be `nil`. */
export class RubyDataNil {
  presence: RubyDataPresence

  constructor(presence: RubyDataPresence) {
    this.presence = presence
  }

  toString(): string {
    return this.presence.nilable ? ', nil' : ''
  }
}

type RubyDataCallArgs = {
  /** The class that has the method: `Address`, `Time`. */
  receiver: string
  method: string
  /** The expression that holds the JSON value. */
  subject: string
  presence: RubyDataPresence
}

/**
 * A JSON value that a method of a class reads: `Address.from_hash(…)`,
 * `Time.iso8601(…)`. A value that can be `nil` is read only when it is
 * there.
 */
export class RubyDataCall {
  receiver: string
  method: string
  subject: string
  presence: RubyDataPresence

  constructor({ receiver, method, subject, presence }: RubyDataCallArgs) {
    this.receiver = receiver
    this.method = method
    this.subject = subject
    this.presence = presence
  }

  toString(): string {
    return this.presence.nilable
      ? `${this.subject}&.then { |value| ${this.receiver}.${this.method}(value) }`
      : `${this.receiver}.${this.method}(${this.subject})`
  }
}

type RubyDataSendArgs = {
  /** The expression that holds the Ruby value. */
  subject: string
  method: string
  presence: RubyDataPresence
}

/** A Ruby value that writes its own JSON form: `address.to_h`, `placed_at&.iso8601`. */
export class RubyDataSend {
  receiver: RubyReceiver
  method: string

  constructor({ subject, method, presence }: RubyDataSendArgs) {
    this.receiver = new RubyReceiver({ subject, nilable: presence.nilable })
    this.method = method
  }

  toString(): string {
    return `${this.receiver}${this.method}`
  }
}

type RubyDataEachArgs = {
  /** The expression that holds the array or the hash. */
  subject: string
  presence: RubyDataPresence
  /** The method that gives each element to the block: `map`, `transform_values`. */
  method: string
  /** The name of one element in the block. */
  variable: string
  /** The expression that changes one element. */
  element: Stringable
}

/** An array or a hash with each element changed: `items.map { |item| item.to_h }`. */
export class RubyDataEach {
  receiver: RubyReceiver
  method: string
  variable: string
  element: Stringable

  constructor(
    { subject, presence, method, variable, element }: RubyDataEachArgs,
  ) {
    this.receiver = new RubyReceiver({ subject, nilable: presence.nilable })
    this.method = method
    this.variable = variable
    this.element = element
  }

  toString(): string {
    return `${this.receiver}${this.method} { |${this.variable}| ${this.element} }`
  }
}

type RubyDataElementsArgs = {
  /** The two expressions that hold the array or the hash. */
  subject: RubyDataSubject
  presence: RubyDataPresence
  method: string
  /** The two expressions that hold one element in the block. */
  elementSubject: RubyDataSubject
  element: RubyDataValue
}

/**
 * How an array or a hash changes between its two forms: each element is
 * changed, when the element has two forms. An array of strings is the
 * same array in both.
 */
export class RubyDataElements {
  decode: Stringable
  encode: Stringable
  converts: boolean

  constructor(
    { subject, presence, method, elementSubject, element }:
      RubyDataElementsArgs,
  ) {
    const each = {
      decode: new RubyDataEach({
        subject: subject.json,
        presence,
        method,
        variable: elementSubject.json,
        element: element.decode,
      }),
      encode: new RubyDataEach({
        subject: subject.ruby,
        presence,
        method,
        variable: elementSubject.ruby,
        element: element.encode,
      }),
    }

    const { decode, encode } = element.converts
      ? each
      : { decode: subject.json, encode: subject.ruby }

    this.decode = decode
    this.encode = encode
    this.converts = element.converts
  }
}
