import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemRecord, TypeSystemValue } from '@skmtc/core/TypeSystem'
import { CsAttribute } from '@skmtc/lang-csharp/CsAttribute'
import { CsGeneric } from '@skmtc/lang-csharp/CsGeneric'
import { CsNameScope } from '@skmtc/lang-csharp/CsNameScope'
import { CsNullable } from '@skmtc/lang-csharp/CsNullable'
import { CsProperty } from '@skmtc/lang-csharp/CsProperty'
import { CsRecord } from '@skmtc/lang-csharp/CsRecord'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import { csRecordMembers } from '@skmtc/lang-csharp/keywords'
import { CsName } from '@skmtc/lang-csharp/CsName'
import { CsStringLiteral } from '@skmtc/lang-csharp/CsStringLiteral'
import { EXTENSION_DATA_NAME, JSON_ELEMENT } from './base.ts'
import { toCsStjType } from './CsStj.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type CsStjRecordArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  objectSchema: OasObject
  /** The name of the record. No property can have it. */
  typeName: string
  generatorKey: GeneratorKey
}

/**
 * An object with properties, as a record is declared: what follows
 * `public sealed record Order`.
 *
 * ```csharp
 * {
 *     /// <summary>
 *     /// The id of the order.
 *     /// </summary>
 *     [JsonPropertyName("id")]
 *     public required string Id { get; init; }
 *
 *     [JsonPropertyName("shipTo")]
 *     [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
 *     public Address? ShipTo { get; init; }
 * }
 * ```
 *
 * `System.Text.Json` leaves out a key that the record has no property
 * for. An object with `additionalProperties` beside its properties gets
 * one more member, which keeps those keys: see `CsStjExtensionData`.
 */
export class CsStjRecord extends CsSnippet {
  type = 'object' as const
  // The fields of the TypeSystemObject contract that peers read.
  objectProperties: Maybe<CsStjRecord>
  recordProperties: Maybe<TypeSystemRecord> = nothing
  modifiers: Modifiers = { required: true, nullable: false }
  members: CsStjProperty[]
  // The member for the keys that no property has. `nothing` for an
  // object that allows none, or says nothing about them.
  extensionData: Maybe<CsStjExtensionData>
  // The type of each property by its key.
  properties: Record<string, TypeSystemValue>
  // The comment above the declaration: C#'s definition reads it here.
  description: Maybe<string>
  value: CsRecord

  constructor(
    { context, generatorKey, destinationPath, objectSchema, typeName }:
      CsStjRecordArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    const { properties, required } = objectSchema

    this.description = objectSchema.description

    // Two keys can give one C# name (`user-id` and `user_id`). A property
    // cannot have the name of its record, or of a member that every
    // record has.
    const names = new CsNameScope([typeName, ...csRecordMembers])

    this.members = Object.entries(properties).map(([key, property]) =>
      new CsStjProperty({
        context,
        destinationPath,
        key,
        // `shipTo` is `ShipTo`.
        name: names.claim(new CsName(key).toPascal()),
        property,
        // One record serves the request and the response. A `readOnly`
        // property is in responses only and a `writeOnly` one in requests
        // only, so neither can be required in the record.
        required: required.includes(key) && !property.isReadOnly() &&
          !property.isWriteOnly(),
      })
    )

    this.properties = Object.fromEntries(
      this.members.map((member) => [member.key, member.type]),
    )

    // It claims its name after each property has one.
    this.extensionData = objectSchema.additionalProperties.map(() =>
      new CsStjExtensionData({
        context,
        destinationPath,
        name: names.claim(EXTENSION_DATA_NAME),
      })
    )

    this.value = new CsRecord([...this.members, this.extensionData])
    this.objectProperties = new Present(this)
  }

  override toString(): string {
    return `${this.value}`
  }
}

type CsStjPropertyArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  key: string
  /** The C# name: in Pascal case, and unique in its record. */
  name: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  required: boolean
}

/**
 * One property of a record, with the key on the wire in an attribute.
 *
 * A property that can be absent is written only when it has a value:
 * `System.Text.Json` leaves a `null` out. A required property that can be
 * `null` is written as `null`. `CsStjJsonIgnore` says which.
 */
class CsStjProperty extends CsSnippet {
  key: string
  type: TypeSystemValue
  property: CsProperty

  constructor(
    { context, destinationPath, key, name, property, required }:
      CsStjPropertyArgs,
  ) {
    super({ context })

    this.key = key

    this.type = toCsStjType({
      destinationPath,
      schema: property,
      required,
      context,
    })

    this.property = new CsProperty({
      name,
      type: this.type,
      required,
      description: 'description' in property ? property.description : nothing,
      attributes: [
        new CsAttribute({
          name: 'JsonPropertyName',
          arguments: [new CsStringLiteral(key)],
        }),
        new CsStjJsonIgnore({ required, type: this.type }).attribute,
      ],
    })

    this.register({
      imports: ['System.Text.Json.Serialization'],
      destinationPath,
    })
  }

  override toString(): string {
    return `${this.property}`
  }
}

type CsStjJsonIgnoreArgs = {
  required: boolean
  /** The type of the property, which says if its value can be `null`. */
  type: TypeSystemValue
}

/**
 * When `System.Text.Json` writes a `null` of a property. It is the one
 * place that decides the `JsonIgnore` attribute, and it renders nothing:
 * the property reads `attribute`.
 *
 * | Property | Attribute | A `null` is |
 * |---|---|---|
 * | Can be absent | `WhenWritingNull` | left out |
 * | Required, can be `null` | `Never` | written as `null` |
 * | Required, cannot be `null` | none | not a value of the property |
 *
 * The caller of the SDK can give serializer options that leave out each
 * `null`. `Never` keeps the key of a required property in the JSON with
 * those options too.
 */
class CsStjJsonIgnore {
  attribute: Maybe<CsAttribute>

  constructor({ required, type }: CsStjJsonIgnoreArgs) {
    const nullable = 'modifiers' in type && type.modifiers.nullable

    this.attribute = required && !nullable ? nothing : new Present(
      new CsAttribute({
        name: 'JsonIgnore',
        arguments: [new CsStjIgnoreCondition(required ? 'Never' : 'WhenWritingNull')],
      }),
    )
  }
}

/**
 * The argument of `JsonIgnore`:
 * `Condition = JsonIgnoreCondition.WhenWritingNull`.
 */
class CsStjIgnoreCondition {
  condition: 'Never' | 'WhenWritingNull'

  constructor(condition: 'Never' | 'WhenWritingNull') {
    this.condition = condition
  }

  toString(): string {
    return `Condition = JsonIgnoreCondition.${this.condition}`
  }
}

type CsStjExtensionDataArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The C# name, which no property of the record has. */
  name: string
}

/**
 * The member of a record that keeps each key of the JSON that the record
 * has no property for: the `additionalProperties` of an object that also
 * has properties.
 *
 * ```csharp
 * [JsonExtensionData]
 * public IDictionary<string, JsonElement>? AdditionalProperties { get; init; }
 * ```
 *
 * `System.Text.Json` reads those keys into it, and writes them back
 * beside the properties. The attribute takes a dictionary of
 * `JsonElement` or of `object` only, so the type that the document gives
 * the values is not in the C# type.
 */
class CsStjExtensionData extends CsSnippet {
  property: CsProperty

  constructor({ context, destinationPath, name }: CsStjExtensionDataArgs) {
    super({ context })

    this.property = new CsProperty({
      name,
      type: new CsNullable({
        type: new CsGeneric({
          name: 'IDictionary',
          arguments: ['string', JSON_ELEMENT.name],
        }),
        nullable: true,
      }),
      required: false,
      description: nothing,
      attributes: [new CsAttribute({ name: 'JsonExtensionData' })],
    })

    this.register({
      imports: [
        'System.Collections.Generic',
        JSON_ELEMENT.namespace,
        'System.Text.Json.Serialization',
      ],
      destinationPath,
    })
  }

  override toString(): string {
    return `${this.property}`
  }
}
