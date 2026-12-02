import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasString } from '@skmtc/core/oas'
import { CsAttribute, CsAttributes } from '@skmtc/lang-csharp/CsAttribute'
import { CsEnum, CsEnumMember } from '@skmtc/lang-csharp/CsEnum'
import { CsGeneric } from '@skmtc/lang-csharp/CsGeneric'
import { CsNameScope } from '@skmtc/lang-csharp/CsNameScope'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import { toStringLiteral } from '@skmtc/lang-csharp/toStringLiteral'
import { toMemberName } from './base.ts'

type CsStjEnumArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasString
  modifiers: Modifiers
  /** The name of the enum that the declaration declares. */
  typeName: string
  generatorKey: GeneratorKey
}

/**
 * A string with an `enum` where it is declared: an enum with a member
 * for each value, read and written as the text of the value.
 *
 * ```csharp
 * [JsonConverter(typeof(JsonStringEnumConverter<OrderStatus>))]
 * public enum OrderStatus
 * {
 *     [JsonStringEnumMemberName("pending")]
 *     Pending,
 *
 *     [JsonStringEnumMemberName("shipped")]
 *     Shipped
 * }
 * ```
 *
 * The attribute above the head is in `attributes`: C#'s definition reads
 * it there. `JsonStringEnumMemberName` is in .NET 9 and later.
 */
export class CsStjEnum extends CsSnippet {
  type = 'string' as const
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: string | undefined
  enums: string[] | (string | null)[] | undefined
  modifiers: Modifiers
  attributes: CsAttributes
  value: CsEnum

  constructor(
    { context, destinationPath, schema, modifiers, typeName, generatorKey }:
      CsStjEnumArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.format = schema.format
    this.enums = schema.enums
    this.modifiers = modifiers

    this.attributes = new CsAttributes([
      new CsAttribute({
        name: 'JsonConverter',
        arguments: [new CsStjEnumConverter(typeName)],
      }),
    ])

    // Two values can give one name: `+1` and `-1`.
    const names = new CsNameScope()

    this.value = new CsEnum(
      (schema.enums ?? [])
        // `null` is a member of an OpenAPI 3.1 enum. It is not a string.
        .filter((value) => value !== null)
        .map((value) =>
          new CsEnumMember({
            name: names.claim(toMemberName(value)),
            attributes: [
              new CsAttribute({
                name: 'JsonStringEnumMemberName',
                arguments: [toStringLiteral(value)],
              }),
            ],
          })
        ),
    )

    this.register({
      imports: ['System.Text.Json.Serialization'],
      destinationPath,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

/**
 * The converter that reads and writes an enum as the text of its values,
 * as the argument of `JsonConverter`:
 * `typeof(JsonStringEnumConverter<OrderStatus>)`.
 */
class CsStjEnumConverter {
  converter: CsGeneric

  constructor(typeName: string) {
    this.converter = new CsGeneric({
      name: 'JsonStringEnumConverter',
      arguments: [typeName],
    })
  }

  toString(): string {
    return `typeof(${this.converter})`
  }
}
