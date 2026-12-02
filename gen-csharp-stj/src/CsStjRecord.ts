import type { CustomValue } from '@skmtc/core/dsl'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasObject, OasRef, OasSchema } from '@skmtc/core/oas'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { CsAttribute } from '@skmtc/lang-csharp/CsAttribute'
import { CsNameScope } from '@skmtc/lang-csharp/CsNameScope'
import { CsProperty } from '@skmtc/lang-csharp/CsProperty'
import { CsRecord } from '@skmtc/lang-csharp/CsRecord'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import { csRecordMembers } from '@skmtc/lang-csharp/keywords'
import { toStringLiteral } from '@skmtc/lang-csharp/toStringLiteral'
import { toPropertyName } from './base.ts'
import { toCsStjType } from './CsStj.ts'

type CsStjRecordArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  /** The name of the record. No property can have it. */
  typeName: string
  generatorKey: GeneratorKey
}

/**
 * An object with properties, as a record is declared: what follows
 * `public sealed partial record Order`.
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
 * for, so a record reads an object with `additionalProperties` and keeps
 * its declared properties only.
 */
export class CsStjRecord extends CsSnippet {
  members: CsStjProperty[]
  // The type of each property by its key: the contract that peers read.
  properties: Record<string, TypeSystemValue>
  // The comment above the declaration: C#'s definition reads it here.
  description: string | undefined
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

    const { properties, required = [] } = objectSchema

    this.description = objectSchema.description

    // Two keys can give one C# name (`user-id` and `user_id`). A property
    // cannot have the name of its record, or of a member that every
    // record has.
    const names = new CsNameScope([typeName, ...csRecordMembers])

    // `properties` is `null` on a nullable object with a `null` default.
    this.members = Object.entries(properties ?? {}).map(([key, property]) =>
      new CsStjProperty({
        context,
        destinationPath,
        key,
        name: names.claim(toPropertyName(key)),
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

    this.value = new CsRecord(this.members)
  }

  override toString(): string {
    return `${this.value}`
  }
}

type CsStjPropertyArgs = {
  context: GenerateContextType
  destinationPath: string
  key: string
  /** The C# name: from `toPropertyName`, and unique in its record. */
  name: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  required: boolean
}

/**
 * One property of a record, with the key on the wire in an attribute.
 *
 * A property that can be absent is written only when it has a value:
 * `System.Text.Json` leaves a `null` out. A required property that can be
 * `null` is written as `null`.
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
      description: 'description' in property ? property.description : undefined,
      attributes: [
        new CsAttribute({
          name: 'JsonPropertyName',
          arguments: [toStringLiteral(key)],
        }),
        required ? undefined : new CsAttribute({
          name: 'JsonIgnore',
          arguments: [new CsStjWhenWritingNull()],
        }),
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

/**
 * The argument of `JsonIgnore` that leaves a property out of the JSON
 * when its value is `null`.
 */
class CsStjWhenWritingNull {
  toString(): string {
    return 'Condition = JsonIgnoreCondition.WhenWritingNull'
  }
}
