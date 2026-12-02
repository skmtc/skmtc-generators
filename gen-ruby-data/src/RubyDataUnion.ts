import { RubyDataPlain, type RubyDataPlainArgs } from './RubyDataScalars.ts'

/**
 * A `oneOf` or an `anyOf`: `Object`, the value as `JSON.parse` read it.
 *
 * Ruby has no type that is one of several types, and the JSON does not
 * say which member a value is. So the value stays a hash, an array or a
 * scalar, and `to_h` writes it back as it is. The caller reads it into
 * the member it expects: `Cat.from_hash(pet)`. The members are not
 * rendered: the type does not name them.
 */
export class RubyDataUnion extends RubyDataPlain {
  type = 'union' as const

  constructor(args: RubyDataPlainArgs) {
    super({ ...args, name: 'Object' })
  }
}
