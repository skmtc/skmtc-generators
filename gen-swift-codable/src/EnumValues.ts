import type { OasString } from '@skmtc/core/OasString'

/**
 * What a string schema says about its `enum`: the values that are
 * strings, each one once.
 *
 * `null` is a member of an OpenAPI 3.1 enum. It is not a string: the
 * place that uses the type says that the value can be absent. Swift
 * refuses an enum with two cases of one raw value, so a value that the
 * document repeats is kept once.
 */
export class EnumValues {
  values: string[]

  constructor(stringSchema: OasString) {
    this.values = Array.from(
      new Set(
        stringSchema.enums
          .map((values: (string | null)[]) => values.filter((value) => value !== null))
          .valueOr([]),
      ),
    )
  }

  /** Whether the schema has no value that is a string, and thus is a plain string. */
  get isEmpty(): boolean {
    return this.values.length === 0
  }
}
