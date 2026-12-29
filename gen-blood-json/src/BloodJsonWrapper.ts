import type { GenerateContextType } from '@skmtc/core/generate'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { BloodAttribute } from '@skmtc/lang-blood/BloodAttribute'
import { BloodSnippet } from '@skmtc/lang-blood/BloodSnippet'
import { MODEL_DERIVE } from './BloodJsonDerive.ts'

type BloodJsonWrapperArgs = {
  context: GenerateContextType
  value: TypeSystemValue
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

  constructor({ context, value }: BloodJsonWrapperArgs) {
    super({ context })

    this.value = value
  }

  override toString(): string {
    return `{
    pub value: ${this.value},
}`
  }
}
