import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { RsAttribute, RsNameValue } from '@skmtc/lang-rust/RsAttribute'
import { RsNameScope } from '@skmtc/lang-rust/RsNameScope'
import { RsSnippet } from '@skmtc/lang-rust/RsSnippet'
import { RsField, RsStruct } from '@skmtc/lang-rust/RsStruct'
import { ADDITIONAL_PROPERTIES_FIELD, toFieldName } from './base.ts'
import { toRsSerdeType } from './RsSerde.ts'
import { RsSerdeDerive, VALUE_TRAITS } from './RsSerdeDerive.ts'
import { RsSerdeMap } from './RsSerdeObject.ts'

type RsSerdeStructArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  generatorKey: GeneratorKey
}

/**
 * An object with properties, as a struct is declared: the `derive` above
 * `pub struct Order `, and the body that follows it.
 *
 * ```rust
 * #[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
 * pub struct Order {
 *     /// The id of the order.
 *     pub id: String,
 *     #[serde(rename = "shipTo", skip_serializing_if = "Option::is_none")]
 *     pub ship_to: Option<Address>,
 * }
 * ```
 *
 * With `additionalProperties`, the struct has one more field that holds
 * each key that it has no field for.
 */
export class RsSerdeStruct extends RsSnippet {
  fields: RsSerdeField[]
  additionalProperties: RsSerdeAdditionalField | undefined
  // The type of each property by its key: the contract that peers read.
  properties: Record<string, TypeSystemValue>
  // The comment and the attributes above the declaration: Rust's
  // definition reads them here.
  description: Maybe<string>
  attributes: RsSerdeDerive[]
  value: RsStruct

  constructor(
    { context, generatorKey, destinationPath, objectSchema }: RsSerdeStructArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    const { properties, required, additionalProperties } = objectSchema

    this.description = objectSchema.description

    this.attributes = [
      new RsSerdeDerive({ context, destinationPath, traits: VALUE_TRAITS }),
    ]

    // Two keys can give one Rust name (`user-id` and `user_id`), and a
    // struct cannot have two fields of one name.
    const names = new RsNameScope()

    this.fields = Object.entries(properties).map(([key, property]) =>
      new RsSerdeField({
        context,
        destinationPath,
        key,
        name: names.claim(toFieldName(key)),
        property,
        // One struct serves the request and the response. A `readOnly`
        // property is in responses only and a `writeOnly` one in requests
        // only, so neither can be required in the struct.
        required: required.includes(key) && !property.isReadOnly() &&
          !property.isWriteOnly(),
      })
    )

    this.properties = Object.fromEntries(
      this.fields.map((field) => [field.key, field.type]),
    )

    this.additionalProperties = additionalProperties
      ? new RsSerdeAdditionalField({
        context,
        generatorKey,
        destinationPath,
        name: names.claim(ADDITIONAL_PROPERTIES_FIELD),
        schema: additionalProperties,
      })
      : undefined

    this.value = new RsStruct([...this.fields, this.additionalProperties])
  }

  override toString(): string {
    return `${this.value}`
  }
}

type RsSerdeFieldArgs = {
  context: GenerateContextType
  destinationPath: string
  key: string
  /** The Rust name: the key in snake case, and unique in its struct. */
  name: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  required: boolean
}

/**
 * One property of a struct: its field, with the key on the wire in the
 * `serde` attribute when the Rust name is another one.
 *
 * ```rust
 * /// Where the order goes.
 * #[serde(rename = "shipTo", skip_serializing_if = "Option::is_none")]
 * pub ship_to: Option<Address>,
 * ```
 *
 * A property that can be absent is left out of the JSON when it is
 * `None`. A property that is required and nullable is written as `null`.
 */
class RsSerdeField extends RsSnippet {
  key: string
  type: TypeSystemValue
  field: RsField

  constructor(
    { context, destinationPath, key, name, property, required }: RsSerdeFieldArgs,
  ) {
    super({ context })

    this.key = key

    this.type = toRsSerdeType({
      destinationPath,
      schema: property,
      required,
      context,
    })

    // A `$ref` holds the description beside it as plain text. A custom
    // value has none.
    const description = property.isRef()
      ? Maybe.fromUndefined(property.description)
      : 'description' in property
      ? property.description
      : nothing

    this.field = new RsField({
      name,
      type: this.type,
      // `RsField` takes plain text, and writes no comment for `''`.
      description: description.valueOr(''),
      attributes: [
        new RsAttribute({
          name: 'serde',
          arguments: [
            name === key ? undefined : new RsNameValue({ name: 'rename', value: key }),
            required
              ? undefined
              : new RsNameValue({ name: 'skip_serializing_if', value: 'Option::is_none' }),
          ],
        }),
      ],
    })
  }

  override toString(): string {
    return `${this.field}`
  }
}

type RsSerdeAdditionalFieldArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  destinationPath: string
  /** The Rust name: unique in its struct. */
  name: string
  schema: true | OasSchema | OasRef<'schema'>
}

/**
 * The field of a struct that holds each property that the schema does
 * not name: the `additionalProperties` of an object with properties.
 *
 * ```rust
 * #[serde(flatten)]
 * pub additional_properties: HashMap<String, i64>,
 * ```
 *
 * serde reads each key that no other field takes into the map, and writes
 * the keys of the map beside the other fields.
 */
class RsSerdeAdditionalField extends RsSnippet {
  type: RsSerdeMap
  field: RsField

  constructor(
    { context, generatorKey, destinationPath, name, schema }: RsSerdeAdditionalFieldArgs,
  ) {
    super({ context })

    this.type = new RsSerdeMap({
      context,
      generatorKey,
      destinationPath,
      schema,
      modifiers: { required: true },
    })

    this.field = new RsField({
      name,
      type: this.type,
      attributes: [new RsAttribute({ name: 'serde', arguments: ['flatten'] })],
    })
  }

  override toString(): string {
    return `${this.field}`
  }
}
