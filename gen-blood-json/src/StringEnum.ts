import type { OasString } from '@skmtc/core/OasString'

/**
 * What the document says about the values of a string: the values of its
 * `enum` that are strings.
 *
 * `null` is a member of an OpenAPI 3.1 enum. It is not a string: the
 * `nullable` of the schema says it, and the type is then an `Option`.
 *
 * `std.Json` refuses an empty name for a variant. So an `enum` that has the
 * value `''` declares no Blood enum, and the type is a `str`.
 */
export class StringEnum {
  values: string[]
  isDeclared: boolean

  constructor(stringSchema: OasString) {
    this.values = stringSchema.enums
      .map((values: (string | null)[]) => values.filter((value) => value !== null))
      .valueOr([])

    this.isDeclared = this.values.length > 0 && !this.values.includes('')
  }
}
