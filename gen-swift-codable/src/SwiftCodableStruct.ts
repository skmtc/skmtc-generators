import { List } from '@skmtc/core/List'
import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { SwiftAssignment } from '@skmtc/lang-swift/SwiftAssignment'
import { SwiftBlock } from '@skmtc/lang-swift/SwiftBlock'
import type { SwiftDefinition } from '@skmtc/lang-swift/SwiftDefinition'
import { SwiftIndented } from '@skmtc/lang-swift/SwiftIndented'
import { SwiftInheritance } from '@skmtc/lang-swift/SwiftInheritance'
import { SwiftInitializer } from '@skmtc/lang-swift/SwiftInitializer'
import { SwiftNameScope } from '@skmtc/lang-swift/SwiftNameScope'
import { SwiftParameter } from '@skmtc/lang-swift/SwiftParameter'
import { SwiftProperty } from '@skmtc/lang-swift/SwiftProperty'
import { SwiftSnippet } from '@skmtc/lang-swift/SwiftSnippet'
import { SwiftStringCase } from '@skmtc/lang-swift/SwiftStringCase'
import { SwiftTypeBody } from '@skmtc/lang-swift/SwiftTypeBody'
import {
  SwiftNestedTypes,
  type SwiftTypeScope,
} from '@skmtc/lang-swift/SwiftTypeScope'
import {
  CODING_KEY_PROTOCOLS,
  CODING_KEYS,
  DEPRECATION_NOTE,
  PROTOCOLS,
  toMemberName,
  toTypeName,
} from './base.ts'
import { toSwiftCodableValue } from './SwiftCodable.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type SwiftCodableStructArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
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
 *     public var kind: Kind
 *
 *     public init(
 *         id: String,
 *         shipTo: Address? = nil,
 *         kind: Kind
 *     ) {
 *         self.id = id
 *         self.shipTo = shipTo
 *         self.kind = kind
 *     }
 *
 *     public enum Kind: String, Codable, Hashable, Sendable, CaseIterable { … }
 *
 *     enum CodingKeys: String, CodingKey {
 *         case id
 *         case shipTo = "ship_to"
 *         case kind
 *     }
 * }
 * ```
 *
 * The parser makes each inline object, union and enum of two values or
 * more a component, so such a property has a `$ref`. An enum of one value
 * stays in place, and the struct declares it inside itself.
 *
 * `Codable` leaves out a key that the struct has no property for, so a
 * struct reads an object with `additionalProperties` and keeps its
 * declared properties only.
 *
 * A struct with a required property that can be `null` also has an
 * `encode(to:)`, because the encoder that Swift writes leaves out the
 * key of a `nil` value.
 */
export class SwiftCodableStruct extends SwiftSnippet {
  fields: SwiftCodableField[]
  // The type of each property by its key: the contract that peers read.
  properties: Record<string, TypeSystemValue>
  // The five parts of the body, in the order that the body has them.
  storedProperties: List<SwiftCodableField>
  initializer: SwiftInitializer
  nestedDeclarations: SwiftDefinition[]
  codingKeys: SwiftCodableCodingKeys
  encoder: Maybe<SwiftCodableEncoder>
  body: SwiftTypeBody

  constructor(
    { context, generatorKey, destinationPath, objectSchema }:
      SwiftCodableStructArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    const { properties, required } = objectSchema

    // Two keys can give one Swift name (`user-id` and `user_id`), and a
    // struct cannot have two properties of one name.
    const names = new SwiftNameScope()

    const nestedTypes = new SwiftNestedTypes({ context, toTypeName })

    this.fields = Object.entries(properties).map(([key, property]) =>
      new SwiftCodableField({
        context,
        destinationPath,
        key,
        name: names.claim(toMemberName(key)),
        property,
        // One struct serves the request and the response. A `readOnly`
        // property is in responses only and a `writeOnly` one in requests
        // only, so neither can be required in the struct.
        required: required.includes(key) && !property.isReadOnly() &&
          !property.isWriteOnly(),
        nestedTypes,
      })
    )

    this.properties = Object.fromEntries(
      this.fields.map((field) => [field.key, field.type]),
    )

    this.storedProperties = new List(this.fields, '\n')

    this.initializer = new SwiftInitializer({
      parameters: this.fields.map((field) => field.parameter),
      statements: this.fields.map((field) => field.assignment),
    })

    // Every field is built, so every nested type is in the list.
    this.nestedDeclarations = nestedTypes.definitions

    this.codingKeys = new SwiftCodableCodingKeys(
      this.fields.map((field) => field.codingKey),
    )

    // With no such property, the struct keeps the encoder that Swift
    // writes.
    this.encoder = this.fields.some((field) => field.writesNull)
      ? new Present(new SwiftCodableEncoder(this.fields.map((field) => field.write)))
      : nothing

    this.body = new SwiftTypeBody({
      inherits: PROTOCOLS,
      members: [
        this.storedProperties,
        this.initializer,
        ...this.nestedDeclarations,
        this.codingKeys,
        this.encoder,
      ],
    })
  }

  override toString(): string {
    return `${this.body}`
  }
}

type SwiftCodableFieldArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  key: string
  /** The Swift name: from `toMemberName`, and unique in its struct. */
  name: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  required: boolean
  /** The nested types of the struct that holds the field. */
  nestedTypes: SwiftTypeScope
}

/**
 * One property of an object, in the five places where a struct writes
 * it: the stored property, the parameter of the initializer, the
 * statement that stores the parameter, the key on the wire, and the
 * statement that encodes it.
 *
 * ```swift
 * /// Where the order goes.
 * public var shipTo: ShipTo?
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
  assignment: SwiftAssignment
  codingKey: SwiftStringCase
  /** The property is required and can be `null`: its key is always on the wire. */
  writesNull: boolean
  write: SwiftCodableKeyWrite | SwiftCodableKeyWriteIfPresent

  constructor(
    { context, destinationPath, key, name, property, required, nestedTypes }:
      SwiftCodableFieldArgs,
  ) {
    super({ context })

    this.key = key

    this.type = toSwiftCodableValue({
      destinationPath,
      schema: property,
      required,
      context,
      // A type that the property needs is named after the property.
      scope: nestedTypes.toChild(name),
      stored: true,
    })

    this.property = new SwiftProperty({
      name,
      type: this.type,
      description: new Present(new SwiftCodableFieldDoc(property)),
    })

    this.parameter = new SwiftParameter({
      name,
      type: this.type,
      optional: !required,
    })

    this.assignment = new SwiftAssignment(name)

    this.codingKey = new SwiftStringCase({ name, value: key })

    // The type holds the nullable of a `$ref` too. A fallback type has no
    // modifiers.
    this.writesNull = required && 'modifiers' in this.type &&
      this.type.modifiers.nullable

    this.write = required
      ? new SwiftCodableKeyWrite(name)
      : new SwiftCodableKeyWriteIfPresent(name)
  }

  override toString(): string {
    return `${this.property}`
  }
}

/**
 * The comment of a property: its description, and a line for a property
 * that the document marks `deprecated`.
 *
 * ```swift
 * /// The old name of the pet.
 * ///
 * /// - Important: Deprecated in the API document.
 * public var nickname: String?
 * ```
 *
 * The property gets no `@available(*, deprecated)`: the initializer sets
 * each property, and the attribute gives a warning there.
 */
class SwiftCodableFieldDoc {
  description: Maybe<string>
  deprecation: Maybe<SwiftCodableDeprecationNote>

  constructor(property: OasSchema | OasRef<'schema'> | CustomValue) {
    // A custom value has no description.
    this.description = 'description' in property ? property.description : nothing

    this.deprecation = 'deprecated' in property && property.deprecated === true
      ? new Present(new SwiftCodableDeprecationNote())
      : nothing
  }

  toString(): string {
    return `${this.description}

${this.deprecation}`
  }
}

/** The line in the comment of a property that the document marks `deprecated`. */
class SwiftCodableDeprecationNote {
  toString(): string {
    return DEPRECATION_NOTE
  }
}

/**
 * The keys of a struct on the wire: the enum that `Codable` reads the
 * name of each property from. It lists every property, and gives a key
 * only where the key is not the name.
 *
 * ```swift
 * enum CodingKeys: String, CodingKey {
 *     case id
 *     case shipTo = "ship_to"
 * }
 * ```
 */
class SwiftCodableCodingKeys {
  inheritance: SwiftInheritance
  keys: SwiftBlock

  constructor(keys: SwiftStringCase[]) {
    this.inheritance = new SwiftInheritance(CODING_KEY_PROTOCOLS)
    this.keys = new SwiftBlock(keys)
  }

  toString(): string {
    return `enum ${CODING_KEYS}${this.inheritance} ${this.keys}`
  }
}

/**
 * The function that writes a struct with a required property that can be
 * `null`: each property under its key, in the order of the struct.
 *
 * ```swift
 * public func encode(to encoder: any Encoder) throws {
 *     var container = encoder.container(keyedBy: CodingKeys.self)
 *     try container.encode(line2, forKey: .line2)
 *     try container.encodeIfPresent(note, forKey: .note)
 * }
 * ```
 */
class SwiftCodableEncoder {
  writes: SwiftIndented

  constructor(
    writes: (SwiftCodableKeyWrite | SwiftCodableKeyWriteIfPresent)[],
  ) {
    this.writes = new SwiftIndented(new List(writes, '\n'))
  }

  toString(): string {
    return `public func encode(to encoder: any Encoder) throws {
    var container = encoder.container(keyedBy: ${CODING_KEYS}.self)
${this.writes}
}`
  }
}

/** The write of a required property: `nil` is written as `null`. */
class SwiftCodableKeyWrite {
  name: string

  constructor(name: string) {
    this.name = name
  }

  toString(): string {
    return `try container.encode(${this.name}, forKey: .${this.name})`
  }
}

/** The write of a property that can be absent: `nil` writes no key. */
class SwiftCodableKeyWriteIfPresent {
  name: string

  constructor(name: string) {
    this.name = name
  }

  toString(): string {
    return `try container.encodeIfPresent(${this.name}, forKey: .${this.name})`
  }
}
