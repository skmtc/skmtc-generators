import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { StackTrail } from '@skmtc/core/StackTrail'
import type { Stringable } from '@skmtc/core/Stringable'
import { RubySnippet } from '@skmtc/lang-ruby/RubySnippet'
import { RubyYardNilable } from '@skmtc/lang-ruby/RubyYard'
import type { RubyDataSubject } from './base.ts'
import { RubyDataPresence } from './RubyDataConversion.ts'

export type RubyDataPlainArgs = {
  context: GenerateContextType
  generatorKey?: GeneratorKey
  stackTrail?: StackTrail
  modifiers: Modifiers
  subject: RubyDataSubject
}

type RubyDataNamedArgs = RubyDataPlainArgs & {
  /** The type as YARD names it: `String`. */
  name: Stringable
}

/**
 * A value that is the same in JSON and in Ruby: a string, a number, a
 * boolean, and any value that the document says nothing about. It
 * renders its YARD type, and its two expressions are the subject itself.
 */
export class RubyDataPlain extends RubySnippet {
  modifiers: Modifiers
  yard: RubyYardNilable
  decode: Stringable
  encode: Stringable
  converts = false

  constructor(
    { context, generatorKey, stackTrail, modifiers, subject, name }:
      RubyDataNamedArgs,
  ) {
    super({ context, generatorKey, stackTrail: stackTrail?.clone() })

    this.modifiers = modifiers

    this.yard = new RubyYardNilable({
      type: name,
      nilable: new RubyDataPresence(modifiers).nilable,
    })

    this.decode = subject.json
    this.encode = subject.ruby
  }

  override toString(): string {
    return `${this.yard}`
  }
}

/** A number: `Numeric`. `JSON.parse` reads `1` as an `Integer` and `1.5` as a `Float`. */
export class RubyDataNumber extends RubyDataPlain {
  type = 'number' as const

  constructor(args: RubyDataPlainArgs) {
    super({ ...args, name: 'Numeric' })
  }
}

/** An integer: `Integer`, which has no limit of size. */
export class RubyDataInteger extends RubyDataPlain {
  type = 'integer' as const

  constructor(args: RubyDataPlainArgs) {
    super({ ...args, name: 'Integer' })
  }
}

/** A boolean: `Boolean`, the name that YARD has for `true` and `false`. */
export class RubyDataBoolean extends RubyDataPlain {
  type = 'boolean' as const

  constructor(args: RubyDataPlainArgs) {
    super({ ...args, name: 'Boolean' })
  }
}

/** A schema with no type: `Object`, any value that `JSON.parse` gives. */
export class RubyDataUnknown extends RubyDataPlain {
  type = 'unknown' as const

  constructor(args: RubyDataPlainArgs) {
    super({ ...args, name: 'Object' })
  }
}

/** No value: `nil`. */
export class RubyDataVoid extends RubyDataPlain {
  type = 'void' as const

  constructor(args: RubyDataPlainArgs) {
    super({ ...args, name: 'nil', modifiers: { required: true, nullable: false } })
  }
}

/** A value that the caller made: it renders as it is. */
export class RubyDataCustom extends RubyDataPlain {
  type = 'custom' as const
}
