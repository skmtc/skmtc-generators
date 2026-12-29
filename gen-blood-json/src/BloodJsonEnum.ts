import type { GenerateContextType } from '@skmtc/core/generate'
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
  // The attributes above the declaration: Blood's definition reads them here.
  attributes: BloodAttribute[] = [ENUM_DERIVE]
  variants: BloodBlock

  constructor({ context, schema }: BloodJsonEnumArgs) {
    super({ context, stackTrail: schema.stackTrail.clone() })

    // Two values can give one name: `+1` and `-1` both give `X1`.
    const names = new BloodNameScope()

    this.variants = new BloodBlock(
      new StringEnum(schema).values.map((value) =>
        new BloodVariant({
          name: names.claim(toVariantName(value)),
          attribute: new BloodAttribute({
            name: 'std.Json',
            arguments: [
              new BloodNamedArgument({ name: 'rename', value: new BloodStringLiteral(value) }),
            ],
          }),
        })
      ),
    )
  }

  override toString(): string {
    return `${this.variants}`
  }
}
