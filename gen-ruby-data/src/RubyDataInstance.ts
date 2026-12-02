import type { RubyDataSubject } from './base.ts'
import { FROM_HASH, TO_H } from './base.ts'
import {
  RubyDataCall,
  RubyDataNil,
  type RubyDataPresence,
  RubyDataSend,
} from './RubyDataConversion.ts'

type RubyDataInstanceArgs = {
  /** The name of the `Data` class. */
  name: string
  subject: RubyDataSubject
  presence: RubyDataPresence
}

/**
 * A value of a `Data` class, where it is a member of another one. Its
 * YARD type is the name of the class. `from_hash` of the class reads its
 * JSON object, and `to_h` of the value writes it.
 */
export class RubyDataInstance {
  name: string
  nil: RubyDataNil
  decode: RubyDataCall
  encode: RubyDataSend
  converts = true

  constructor({ name, subject, presence }: RubyDataInstanceArgs) {
    this.name = name
    this.nil = new RubyDataNil(presence)

    this.decode = new RubyDataCall({
      receiver: name,
      method: FROM_HASH,
      subject: subject.json,
      presence,
    })

    this.encode = new RubyDataSend({
      subject: subject.ruby,
      method: TO_H,
      presence,
    })
  }

  toString(): string {
    return `${this.name}${this.nil}`
  }
}
