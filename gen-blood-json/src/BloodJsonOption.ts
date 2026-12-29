import type { Modifiers } from '@skmtc/core/Modifiers'
import type { Stringable } from '@skmtc/core/Stringable'
import { BloodOption } from '@skmtc/lang-blood/BloodGeneric'

/**
 * A type with its modifiers: `Option<str>` for a value that can be absent
 * or `null`, and `str` for any other.
 */
export class BloodJsonOption {
  type: Stringable

  constructor(type: Stringable, { required, nullable }: Modifiers) {
    this.type = required && nullable !== true ? type : new BloodOption(type)
  }

  toString(): string {
    return `${this.type}`
  }
}
