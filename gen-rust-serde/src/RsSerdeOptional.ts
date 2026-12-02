import type { Stringable } from '@skmtc/core/dsl'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { RsGeneric } from '@skmtc/lang-rust/RsGeneric'

type RsSerdeOptionalArgs = {
  type: Stringable
  modifiers: Modifiers
}

/**
 * A type where it is written, with its `Option`. It is the one place that
 * decides an `Option`.
 *
 * A value that can be absent or `null` is `Option<String>`, and `None` is
 * the absent value. serde reads a key that is absent and a `null` into
 * `None`.
 */
export class RsSerdeOptional {
  type: RsGeneric | Stringable

  constructor({ type, modifiers }: RsSerdeOptionalArgs) {
    this.type = !modifiers.required || modifiers.nullable === true
      ? new RsGeneric({ name: 'Option', arguments: [type] })
      : type
  }

  toString(): string {
    return `${this.type}`
  }
}
