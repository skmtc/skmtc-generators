import type { Stringable } from '@skmtc/core/Stringable'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { SwiftOptional } from '@skmtc/lang-swift/SwiftOptional'

type SwiftCodableOptionalArgs = {
  type: Stringable
  modifiers: Modifiers
}

/**
 * A type where it is written, with what the place says about absence. It
 * is the one place that decides the question mark.
 *
 * Where the value can be absent or `null`, the type is an optional:
 * `String?`. `Codable` reads a key that is absent and a key that is
 * `null` as `nil`, and leaves a `nil` value out of what it writes.
 */
export class SwiftCodableOptional {
  type: SwiftOptional

  constructor({ type, modifiers }: SwiftCodableOptionalArgs) {
    this.type = new SwiftOptional({
      type,
      optional: !modifiers.required || modifiers.nullable === true,
    })
  }

  toString(): string {
    return `${this.type}`
  }
}
