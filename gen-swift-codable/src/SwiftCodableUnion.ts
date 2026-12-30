import { List } from '@skmtc/core/List'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasUnion } from '@skmtc/core/OasUnion'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createEnum } from '@skmtc/lang-swift/createIdentifier'
import type { SwiftDefinition } from '@skmtc/lang-swift/SwiftDefinition'
import { SwiftEnumCase } from '@skmtc/lang-swift/SwiftEnumCase'
import { SwiftIndented } from '@skmtc/lang-swift/SwiftIndented'
import { SwiftNameScope } from '@skmtc/lang-swift/SwiftNameScope'
import { SwiftSnippet } from '@skmtc/lang-swift/SwiftSnippet'
import { SwiftTypeBody } from '@skmtc/lang-swift/SwiftTypeBody'
import {
  SwiftNestedTypes,
  type SwiftTypeScope,
} from '@skmtc/lang-swift/SwiftTypeScope'
import {
  JSON_VALUE,
  PROTOCOLS,
  toMemberName,
  toTypeName,
  toUnionMemberPart,
} from './base.ts'
import { toSwiftCodableValue } from './SwiftCodable.ts'
import { SwiftCodableOptional } from './SwiftCodableOptional.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type SwiftCodableUnionArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasUnion
  modifiers: Modifiers
  generatorKey: GeneratorKey
  scope: SwiftTypeScope
}

/**
 * A `oneOf` or an `anyOf`: the name of an enum with a case for each
 * member, or `JSONValue`.
 *
 * The parser says if the discriminator alone picks the member of a value
 * (`isDiscriminable`). Then each member reads only its own values, and
 * the union is an enum: `SwiftCodableInlineUnion` declares it in the
 * scope and gives its name.
 *
 * For any other union, `Codable` cannot tell which member a value is: it
 * reads an object into the first struct that has its required keys, and
 * leaves out the keys that the struct does not have. So that union is
 * `JSONValue`, the JSON of the value as the API sent it, and the caller
 * reads it into the member it expects (`try pet.decode(Cat.self)`).
 */
export class SwiftCodableUnion extends SwiftSnippet {
  type = 'union' as const
  /** The one form that the union has. */
  shape: SwiftCodableInlineUnion | SwiftCodableOpenUnion
  // The two fields of the TypeSystemUnion contract that peers read. The
  // discriminator is `nothing` for a union that has none.
  members: TypeSystemValue[]
  discriminator: Maybe<string>
  modifiers: Modifiers
  annotation: SwiftCodableOptional

  constructor(
    { context, generatorKey, destinationPath, schema, modifiers, scope }:
      SwiftCodableUnionArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.shape = schema.isDiscriminable()
      ? new SwiftCodableInlineUnion({
        context,
        generatorKey,
        destinationPath,
        schema,
        scope,
      })
      : new SwiftCodableOpenUnion()

    this.members = this.shape.members
    this.discriminator = schema.discriminator.map(({ propertyName }) => propertyName)

    this.modifiers = modifiers
    this.annotation = new SwiftCodableOptional({ type: this.shape, modifiers })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/** A union that names no member: `JSONValue`. Its members are not rendered. */
class SwiftCodableOpenUnion {
  members: never[] = []

  toString(): string {
    return JSON_VALUE
  }
}

type SwiftCodableInlineUnionArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasUnion
  generatorKey: GeneratorKey
  scope: SwiftTypeScope
}

/**
 * A union that its discriminator decides: an enum that the scope
 * declares, and its name. The scope of a model makes it the declaration
 * of the model.
 */
class SwiftCodableInlineUnion extends SwiftSnippet {
  name: string
  // The type of each member: the contract that peers read.
  members: TypeSystemValue[]

  constructor(
    { context, generatorKey, destinationPath, schema, scope }:
      SwiftCodableInlineUnionArgs,
  ) {
    super({ context, generatorKey })

    const union = new SwiftCodableUnionEnum({
      context,
      generatorKey,
      destinationPath,
      schema,
    })

    this.members = union.members.map((member) => member.type)
    this.name = scope.declare({ createIdentifier: createEnum, value: union })
  }

  override toString(): string {
    return this.name
  }
}

type SwiftCodableUnionEnumArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasUnion
  generatorKey: GeneratorKey
}

/**
 * A union, as an enum is declared: what follows `public enum Pet`.
 *
 * ```swift
 * : Codable, Hashable, Sendable {
 *     case cat(Cat)
 *     case dog(Dog)
 *
 *     public init(from decoder: any Decoder) throws {
 *         let container = try decoder.singleValueContainer()
 *
 *         if let value = try? container.decode(Cat.self) {
 *             self = .cat(value)
 *         } else if let value = try? container.decode(Dog.self) {
 *             self = .dog(value)
 *         } else {
 *             throw DecodingError.dataCorruptedError(…)
 *         }
 *     }
 *
 *     public func encode(to encoder: any Encoder) throws {
 *         var container = encoder.singleValueContainer()
 *
 *         switch self {
 *         case .cat(let value): try container.encode(value)
 *         case .dog(let value): try container.encode(value)
 *         }
 *     }
 * }
 * ```
 *
 * The enum is on the wire what its member is: it adds no key. Each
 * member allows only its own values for the discriminator, so only one
 * member reads a value.
 */
class SwiftCodableUnionEnum extends SwiftSnippet {
  members: SwiftCodableUnionMember[]
  // The four parts of the body, in the order that the body has them.
  cases: List<SwiftCodableUnionMember>
  decoder: SwiftCodableUnionDecoder
  encoder: SwiftCodableUnionEncoder
  nestedDeclarations: SwiftDefinition[]
  body: SwiftTypeBody

  constructor(
    { context, generatorKey, destinationPath, schema }:
      SwiftCodableUnionEnumArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    // Two members can give one name: `user_event` and `UserEvent`.
    const names = new SwiftNameScope()

    const nestedTypes = new SwiftNestedTypes({ context, toTypeName })

    this.members = schema.members.map((member, index) =>
      new SwiftCodableUnionMember({
        context,
        destinationPath,
        member,
        part: toUnionMemberPart(member, index),
        names,
        nestedTypes,
      })
    )

    this.cases = new List(this.members, '\n')

    this.decoder = new SwiftCodableUnionDecoder(
      this.members.map((member) => member.read),
    )

    this.encoder = new SwiftCodableUnionEncoder(
      this.members.map((member) => member.write),
    )

    // Every member is built, so every nested type is in the list.
    this.nestedDeclarations = nestedTypes.definitions

    this.body = new SwiftTypeBody({
      inherits: PROTOCOLS,
      members: [
        this.cases,
        this.decoder,
        this.encoder,
        ...this.nestedDeclarations,
      ],
    })
  }

  override toString(): string {
    return `${this.body}`
  }
}

type SwiftCodableUnionMemberArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  member: OasSchema | OasRef<'schema'>
  /** What names the member: from `toUnionMemberPart`. */
  part: string
  /** The names of the cases of the enum. */
  names: SwiftNameScope
  /** The nested types of the enum that holds the member. */
  nestedTypes: SwiftTypeScope
}

/**
 * One member of a union, in the three places where an enum writes it:
 * its case, the branch that reads it, and the case that writes it.
 */
class SwiftCodableUnionMember extends SwiftSnippet {
  type: TypeSystemValue
  enumCase: SwiftEnumCase
  read: SwiftCodableUnionRead
  write: SwiftCodableUnionWrite

  constructor(
    { context, destinationPath, member, part, names, nestedTypes }:
      SwiftCodableUnionMemberArgs,
  ) {
    super({ context })

    const name = names.claim(toMemberName(part))

    this.type = toSwiftCodableValue({
      destinationPath,
      schema: member,
      required: true,
      context,
      // A type that the member needs is named after the member.
      scope: nestedTypes.toChild(part),
    })

    this.enumCase = new SwiftEnumCase({
      name,
      rawValue: nothing,
      payload: new Present(this.type),
    })
    this.read = new SwiftCodableUnionRead({ name, type: this.type })
    this.write = new SwiftCodableUnionWrite(name)
  }

  override toString(): string {
    return `${this.enumCase}`
  }
}

type SwiftCodableUnionReadArgs = {
  name: string
  type: TypeSystemValue
}

/** The branch that reads one member: the value is the member when the member reads it. */
class SwiftCodableUnionRead {
  name: string
  type: TypeSystemValue

  constructor({ name, type }: SwiftCodableUnionReadArgs) {
    this.name = name
    this.type = type
  }

  toString(): string {
    return `if let value = try? container.decode(${this.type}.self) {
    self = .${this.name}(value)
}`
  }
}

/** The case that writes one member, as the member writes itself. */
class SwiftCodableUnionWrite {
  name: string

  constructor(name: string) {
    this.name = name
  }

  toString(): string {
    return `case .${this.name}(let value): try container.encode(value)`
  }
}

/**
 * The initializer that reads a union: the value is the first member that
 * reads it, and no member is an error.
 */
class SwiftCodableUnionDecoder {
  reads: SwiftIndented

  constructor(reads: SwiftCodableUnionRead[]) {
    this.reads = new SwiftIndented(
      new List(reads, ' else '),
    )
  }

  toString(): string {
    return `public init(from decoder: any Decoder) throws {
    let container = try decoder.singleValueContainer()

${this.reads} else {
        throw DecodingError.dataCorruptedError(
            in: container,
            debugDescription: "The value is no member of \\(Self.self)."
        )
    }
}`
  }
}

/**
 * The function that writes a union: the member that the value is. Swift
 * writes a case at the level of its `switch`.
 */
class SwiftCodableUnionEncoder {
  writes: SwiftIndented

  constructor(writes: SwiftCodableUnionWrite[]) {
    this.writes = new SwiftIndented(new List(writes, '\n'))
  }

  toString(): string {
    return `public func encode(to encoder: any Encoder) throws {
    var container = encoder.singleValueContainer()

    switch self {
${this.writes}
    }
}`
  }
}
