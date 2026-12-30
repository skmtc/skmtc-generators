import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasString } from '@skmtc/core/OasString'
import { BloodAttribute, BloodNamedArgument } from '@skmtc/lang-blood/BloodAttribute'
import { BloodBlock } from '@skmtc/lang-blood/BloodBlock'
import { BloodVariant } from '@skmtc/lang-blood/BloodMember'
import { BloodNameScope } from '@skmtc/lang-blood/BloodNameScope'
import { BloodSnippet } from '@skmtc/lang-blood/BloodSnippet'
import { BloodStringLiteral } from '@skmtc/lang-blood/BloodStringLiteral'
import { toVariantName } from './base.ts'
import { ENUM_DERIVE } from './BloodJsonDerive.ts'
import { StringEnum } from './StringEnum.ts'

type BloodJsonEnumArgs = {
  context: GenerateContextType
  schema: OasString
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * A string with an `enum`, as it is declared: a variant for each value.
 *
 * ```blood
 * @derive(std.Json, Copy, Eq, Show)
 * pub enum Flavor {
 *     @std.Json(rename: "red-velvet")
 *     RedVelvet,
 * }
 * ```
 *
 * `std.Json` refuses a value that is not a variant.
 */
export class BloodJsonEnum extends BloodSnippet {
  type = 'string' as const
  // format and enums are a part of the TypeSystemString contract.
  format: Maybe<string>
  enums: Maybe<string[] | (string | null)[]>
  modifiers: Modifiers
  // The attributes above the declaration: Blood's definition reads them here.
  attributes: BloodAttribute[] = [ENUM_DERIVE]
  variants: BloodBlock

  constructor({ context, modifiers, schema, generatorKey }: BloodJsonEnumArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.format = schema.format
    this.enums = schema.enums
    this.modifiers = modifiers

    // Two values can give one name: `+1` and `-1` both give `X1`.
    const names = new BloodNameScope()

    this.variants = new BloodBlock(
      new StringEnum(schema).values.map((value) =>
        new BloodVariant({
          name: names.claim(toVariantName(value)),
          attribute: new Present(
            new BloodAttribute({
              name: 'std.Json',
              arguments: [
                new BloodNamedArgument({ name: 'rename', value: new BloodStringLiteral(value) }),
              ],
            }),
          ),
          type: nothing,
        })
      ),
    )
  }

  override toString(): string {
    return `${this.variants}`
  }
}
