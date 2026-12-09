import type { OasString } from '@skmtc/core/OasString'

/**
 * What the document says about the values of a string: the values of its
 * `enum` that are strings.
 *
 * `null` is a member of an OpenAPI 3.1 enum. It is not a string: the
 * `nullable` of the schema says it, and the type is then an `Option`.
 */
export class StringEnum {
  values: string[]
  isEmpty: boolean

  constructor(stringSchema: OasString) {
    this.values = stringSchema.enums
      .map((values: (string | null)[]) => values.filter((value) => value !== null))
      .valueOr([])
    this.isEmpty = this.values.length === 0
  }
}
