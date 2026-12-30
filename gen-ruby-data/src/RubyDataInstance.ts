import { nothing, Present } from '@skmtc/core/Nothing'
import type { Stringable } from '@skmtc/core/Stringable'
import {
  RubyGuarded,
  RubyInlineArguments,
  RubySend,
} from '@skmtc/lang-ruby/RubyExpression'
import { RubyYardNilable } from '@skmtc/lang-ruby/RubyYard'
import type { RubyDataSubject } from './base.ts'
import { AS_JSON, FROM_HASH } from './base.ts'
import type { RubyDataPresence } from './RubyDataConversion.ts'

type RubyDataInstanceArgs = {
  /** The `Data` class, as the code of the file reads it: `Pet`, `Models::Pet`. */
  name: Stringable
  subject: RubyDataSubject
  presence: RubyDataPresence
}

/**
 * A value of a `Data` class, where it is a member of another one. Its
 * YARD type is the name of the class. `from_hash` of the class reads its
 * JSON object, and `as_json` of the value gives it.
 *
 * ```ruby
 * hash["owner"] && Owner.from_hash(hash["owner"])
 * owner&.as_json
 * ```
 */
export class RubyDataInstance {
  type: RubyYardNilable
  decode: RubyGuarded
  encode: RubySend
  converts = true

  constructor({ name, subject, presence }: RubyDataInstanceArgs) {
    this.type = new RubyYardNilable({ type: name, nilable: presence.nilable })

    this.decode = new RubyGuarded({
      subject: subject.json,
      nilable: presence.nilable,
      value: new RubySend({
        subject: name,
        method: FROM_HASH,
        arguments: new Present(new RubyInlineArguments([subject.json])),
      }),
    })

    this.encode = new RubySend({
      subject: subject.ruby,
      nilable: presence.nilable,
      method: AS_JSON,
      arguments: nothing,
    })
  }

  toString(): string {
    return `${this.type}`
  }
}
