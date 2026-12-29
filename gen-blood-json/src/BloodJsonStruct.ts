import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { BloodAttribute, BloodNamedArgument } from '@skmtc/lang-blood/BloodAttribute'
import { BloodBlock } from '@skmtc/lang-blood/BloodBlock'
import { BloodField } from '@skmtc/lang-blood/BloodMember'
import { BloodNameScope } from '@skmtc/lang-blood/BloodNameScope'
import { BloodSnippet } from '@skmtc/lang-blood/BloodSnippet'
import { BloodStringLiteral } from '@skmtc/lang-blood/BloodStringLiteral'
import { toFieldName } from './base.ts'
import { toBloodJsonType } from './BloodJson.ts'
import { MODEL_DERIVE } from './BloodJsonDerive.ts'

type BloodJsonStructArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * An object with properties, as it is declared: a field for each property.
 *
 * ```blood
 * @derive(std.Json, Eq, Show)
 * pub struct Cake {
 *     pub name: str,
 *     @std.Json(rename: "recipeNotes", omit_empty)
 *     pub recipe_notes: Option<str> = .None,
 * }
 * ```
 */
export class BloodJsonStruct extends BloodSnippet {
  type = 'object' as const
  // The two fields of the TypeSystemObject contract that peers read.
  objectProperties: null = null
  recordProperties: null = null
  modifiers: Modifiers
  // The attributes above the declaration: Blood's definition reads them here.
  attributes: BloodAttribute[] = [MODEL_DERIVE]
  fields: BloodBlock

  constructor({ context, destinationPath, modifiers, schema, generatorKey }: BloodJsonStructArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers

    // Two keys can give one name: `user-id` and `user_id`.
    const names = new BloodNameScope()

    this.fields = new BloodBlock(
      // `std.Json` refuses an empty name, so the property `''` has no field.
      Object.entries(schema.properties).filter(([key]) => key !== '').map(([key, property]) =>
        new BloodJsonField({
          context,
          destinationPath,
          key,
          name: names.claim(toFieldName(key)),
          property,
          // One struct serves the request and the response. A `readOnly`
          // property is in responses only and a `writeOnly` one in requests
          // only, so neither can be required in the struct.
          required: schema.required.includes(key) && !property.isReadOnly() &&
            !property.isWriteOnly(),
        })
      ),
    )
  }

  override toString(): string {
    return `${this.fields}`
  }
}

type BloodJsonFieldArgs = {
  context: GenerateContextType
  destinationPath: string
  key: string
  /** The Blood name: unique in its struct. */
  name: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  required: boolean
}

/**
 * One property of a struct.
 *
 * A property that can be absent is `.None` where the code that builds the
 * struct says nothing, and is then left out of the JSON. A property that is
 * required and nullable is written as `null`.
 */
class BloodJsonField extends BloodSnippet {
  type: TypeSystemValue
  field: BloodField

  constructor(
    { context, destinationPath, key, name, property, required }: BloodJsonFieldArgs,
  ) {
    super({ context })

    this.type = toBloodJsonType({ context, destinationPath, schema: property, required })

    // A `$ref` holds the description beside it as plain text. A custom
    // value has none.
    const description = property.isRef()
      ? Maybe.fromUndefined(property.description)
      : 'description' in property
      ? property.description
      : nothing

    // A keyword is written `r#match`, which is the name `match`.
    const isNamedAsKey = name.replace(/^r#/, '') === key

    this.field = new BloodField({
      name,
      type: this.type,
      // `BloodField` takes plain text, and writes no comment for `''`.
      description: description.valueOr(''),
      attribute: new BloodAttribute({
        name: 'std.Json',
        arguments: [
          isNamedAsKey
            ? undefined
            : new BloodNamedArgument({ name: 'rename', value: new BloodStringLiteral(key) }),
          required ? undefined : 'omit_empty',
        ],
      }),
      defaultValue: required ? undefined : '.None',
    })
  }

  override toString(): string {
    return `${this.field}`
  }
}
