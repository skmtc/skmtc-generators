import type { CustomValue } from '@skmtc/core/dsl'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasObject, OasRef, OasSchema } from '@skmtc/core/oas'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { SwiftBlock } from '@skmtc/lang-swift/SwiftBlock'
import { SwiftEnumCase } from '@skmtc/lang-swift/SwiftEnumCase'
import { SwiftInitializer, SwiftParameter } from '@skmtc/lang-swift/SwiftInitializer'
import { SwiftList } from '@skmtc/lang-swift/SwiftList'
import { SwiftNameScope } from '@skmtc/lang-swift/SwiftNameScope'
import { SwiftProperty } from '@skmtc/lang-swift/SwiftProperty'
import { SwiftSnippet } from '@skmtc/lang-swift/SwiftSnippet'
import { SwiftTypeBody } from '@skmtc/lang-swift/SwiftTypeBody'
import { toStringLiteral } from '@skmtc/lang-swift/toStringLiteral'
import { PROTOCOLS, toMemberName } from './base.ts'
import { toSwiftCodableStored } from './SwiftCodable.ts'

type SwiftCodableStructArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  generatorKey: GeneratorKey
}

/**
 * An object with properties, as a struct is declared: what follows
 * `public struct Order`.
 *
 * ```swift
 * : Codable, Hashable, Sendable {
 *     /// The id of the order.
 *     public var id: String
 *     public var shipTo: Address?
 *
 *     public init(
 *         id: String,
 *         shipTo: Address? = nil
 *     ) {
 *         self.id = id
 *         self.shipTo = shipTo
 *     }
 *
 *     private enum CodingKeys: String, CodingKey {
 *         case id = "id"
 *         case shipTo = "ship_to"
 *     }
 * }
 * ```
 *
 * `Codable` leaves out a key that the struct has no property for, so a
 * struct reads an object with `additionalProperties` and keeps its
 * declared properties only.
 */
export class SwiftCodableStruct extends SwiftSnippet {
  fields: SwiftCodableField[]
  // The type of each property by its key: the contract that peers read.
  properties: Record<string, TypeSystemValue>
  // The comment above the declaration: Swift's definition reads it here.
  description: string | undefined
  body: SwiftTypeBody

  constructor({ context, generatorKey, destinationPath, objectSchema }: SwiftCodableStructArgs) {
    super({ context, generatorKey, stackTrail: objectSchema.stackTrail.clone() })

    const { properties, required = [] } = objectSchema

    this.description = objectSchema.description

    // Two keys can give one Swift name (`user-id` and `user_id`), and a
    // struct cannot have two properties of one name.
    const names = new SwiftNameScope()

    // `properties` is `null` on a nullable object with a `null` default.
    this.fields = Object.entries(properties ?? {}).map(([key, property]) =>
      new SwiftCodableField({
        context,
        destinationPath,
        key,
        name: names.claim(toMemberName(key)),
        property,
        // One struct serves the request and the response. A `readOnly`
        // property is in responses only and a `writeOnly` one in requests
        // only, so neither can be required in the struct.
        required: required.includes(key) && !property.isReadOnly() && !property.isWriteOnly(),
      })
    )

    this.properties = Object.fromEntries(this.fields.map((field) => [field.key, field.type]))

    this.body = new SwiftTypeBody({
      inherits: PROTOCOLS,
      members: [
        SwiftList.toLines(this.fields),
        new SwiftInitializer({
          parameters: this.fields.map((field) => field.parameter),
          statements: this.fields.map((field) => field.assignment),
        }),
        new SwiftCodableCodingKeys({ keys: this.fields.map((field) => field.codingKey) }),
      ],
    })
  }

  override toString(): string {
    return `${this.body}`
  }
}

type SwiftCodableFieldArgs = {
  context: GenerateContextType
  destinationPath: string
  key: string
  /** The Swift name: from `toMemberName`, and unique in its struct. */
  name: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  required: boolean
}

/**
 * One property of an object, in the four places where a struct writes
 * it: the stored property, the parameter of the initializer, the
 * statement that stores the parameter, and the key on the wire.
 *
 * ```swift
 * /// Where the order goes.
 * public var shipTo: Address?
 * ```
 *
 * A property that can be absent has the default `nil` in the
 * initializer, so a caller names only the values that it has.
 */
class SwiftCodableField extends SwiftSnippet {
  key: string
  type: TypeSystemValue
  property: SwiftProperty
  parameter: SwiftParameter
  assignment: SwiftCodableAssignment
  codingKey: SwiftEnumCase

  constructor({ context, destinationPath, key, name, property, required }: SwiftCodableFieldArgs) {
    super({ context })

    this.key = key

    this.type = toSwiftCodableStored({
      destinationPath,
      schema: property,
      required,
      context,
    })

    this.property = new SwiftProperty({
      name,
      type: this.type,
      description: 'description' in property ? property.description : undefined,
    })

    this.parameter = new SwiftParameter({
      name,
      type: this.type,
      defaultValue: required ? undefined : 'nil',
    })

    this.assignment = new SwiftCodableAssignment({ name })

    this.codingKey = new SwiftEnumCase({ name, rawValue: toStringLiteral(key) })
  }

  override toString(): string {
    return `${this.property}`
  }
}

type SwiftCodableAssignmentArgs = {
  name: string
}

/** The statement of an initializer that stores a parameter: `self.id = id`. */
class SwiftCodableAssignment {
  name: string

  constructor({ name }: SwiftCodableAssignmentArgs) {
    this.name = name
  }

  toString(): string {
    return `self.${this.name} = ${this.name}`
  }
}

type SwiftCodableCodingKeysArgs = {
  keys: SwiftEnumCase[]
}

/**
 * The keys of a struct on the wire: the enum that `Codable` reads the
 * name of each property from.
 *
 * ```swift
 * private enum CodingKeys: String, CodingKey {
 *     case shipTo = "ship_to"
 * }
 * ```
 */
class SwiftCodableCodingKeys {
  keys: SwiftBlock

  constructor({ keys }: SwiftCodableCodingKeysArgs) {
    this.keys = new SwiftBlock(keys)
  }

  toString(): string {
    return `private enum CodingKeys: String, CodingKey ${this.keys}`
  }
}
