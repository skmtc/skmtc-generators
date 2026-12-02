import type { Modifiers } from '@skmtc/core/Modifiers'
import type { Stringable } from '@skmtc/core/Stringable'
import { GoPointer } from '@skmtc/lang-go'

type GoJsonOptionalArgs = {
  type: Stringable
  modifiers: Modifiers
  /** A struct that refers back to itself must do so through a pointer. */
  inCycle?: boolean
}

/**
 * A type whose zero value is a value of its own: a number, a string, a
 * boolean, a struct. It is the one place that decides a pointer.
 *
 * Where the value can be absent or `null`, the type is a pointer:
 * `*string`. A `nil` pointer is the absent value, and `""` stays a value
 * that the API can send and get.
 *
 * A slice, a map, `any` and `time.Time` do not use this class: `nil` or
 * the zero value is their absent value.
 */
export class GoJsonOptional {
  pointer: GoPointer

  constructor({ type, modifiers, inCycle = false }: GoJsonOptionalArgs) {
    this.pointer = new GoPointer({
      type,
      pointer: !modifiers.required || modifiers.nullable === true || inCycle,
    })
  }

  toString(): string {
    return `${this.pointer}`
  }
}
