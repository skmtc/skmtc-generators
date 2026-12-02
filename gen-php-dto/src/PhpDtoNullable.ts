import type { Stringable } from '@skmtc/core/Stringable'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { PhpNullable } from '@skmtc/lang-php/PhpNullable'

/**
 * Whether a value can be `null` in PHP. It is the one place that decides
 * it, for the type of a value and for the code that reads it.
 *
 * PHP has no value for "not there". A property that the document does not
 * require, and a value that can be `null`, are both `null` in PHP.
 */
export class PhpDtoNullability {
  /** Whether the document lets the key of the value be left out. */
  canBeAbsent: boolean
  /** Whether the PHP value can be `null`: for a key that is left out, and for a `null`. */
  canBeNull: boolean

  constructor(modifiers: Modifiers) {
    this.canBeAbsent = modifiers.required !== true
    this.canBeNull = this.canBeAbsent || modifiers.nullable === true
  }
}

type PhpDtoNullableArgs = {
  type: Stringable
  modifiers: Modifiers
  /** Whether `null` is written as a member of a union: the form of a doc comment. */
  union?: boolean
}

/**
 * A type where a value can be absent or `null`: `?string`, `?Address`, or
 * `list<Pet>|null` in a doc comment.
 *
 * `mixed` does not use this class: `null` is one of its values, and PHP
 * refuses `?mixed`.
 */
export class PhpDtoNullable {
  type: PhpNullable

  constructor({ type, modifiers, union }: PhpDtoNullableArgs) {
    this.type = new PhpNullable({
      type,
      nullable: new PhpDtoNullability(modifiers).canBeNull,
      union,
    })
  }

  toString(): string {
    return `${this.type}`
  }
}
