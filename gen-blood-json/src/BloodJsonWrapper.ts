import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { BloodAttribute } from '@skmtc/lang-blood/BloodAttribute'
import { BloodSnippet } from '@skmtc/lang-blood/BloodSnippet'
import { toBloodJsonDeclaredType } from './BloodJson.ts'
import { MODEL_DERIVE } from './BloodJsonDerive.ts'

type BloodJsonWrapperArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasSchema | OasRef<'schema'>
}

/**
 * A model that is one value: a string, a number, an array, a map.
 *
 * ```blood
 * @derive(std.Json, Eq, Show)
 * @std.Json(transparent)
 * pub struct Tags {
 *     pub value: Vec<str>,
 * }
 * ```
 *
 * Blood has no alias of a type. It has this form for a second name of a
 * type: `transparent` makes the JSON of the struct the JSON of its value.
 */
export class BloodJsonWrapper extends BloodSnippet {
  // The attributes above the declaration: Blood's definition reads them here.
  attributes: BloodAttribute[] = [
    MODEL_DERIVE,
    new BloodAttribute({ name: 'std.Json', arguments: ['transparent'] }),
  ]
  value: TypeSystemValue

  constructor({ context, destinationPath, schema }: BloodJsonWrapperArgs) {
    super({ context, stackTrail: schema.stackTrail.clone() })

    this.value = toBloodJsonDeclaredType({ context, destinationPath, schema, required: true })
  }

  override toString(): string {
    return `{
    pub value: ${this.value},
}`
  }
}
