import type { CustomValue } from '@skmtc/core/dsl'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasObject, OasRef, OasSchema } from '@skmtc/core/oas'
import { RubyCall, RubyKeywordArgument } from '@skmtc/lang-ruby/RubyArguments'
import { RubyDoBlock } from '@skmtc/lang-ruby/RubyDoBlock'
import { RubyHash, RubyPair } from '@skmtc/lang-ruby/RubyHash'
import { RubyList } from '@skmtc/lang-ruby/RubyList'
import { RubyKeywordParameter, RubyMethod } from '@skmtc/lang-ruby/RubyMethod'
import { RubyNameScope } from '@skmtc/lang-ruby/RubyNameScope'
import { RubySnippet } from '@skmtc/lang-ruby/RubySnippet'
import { RubySymbol } from '@skmtc/lang-ruby/RubySymbol'
import { RubyYardParam, RubyYardReturn } from '@skmtc/lang-ruby/RubyYard'
import { toStringLiteral } from '@skmtc/lang-ruby/toStringLiteral'
import { FROM_HASH, TO_H, toMemberName } from './base.ts'
import { toRubyDataValue } from './RubyData.ts'
import type { RubyDataValue } from './RubyDataConversion.ts'

type RubyDataClassArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  generatorKey: GeneratorKey
  /** The name of the constant that holds the class. */
  name: string
}

/**
 * An object with properties, as its `Data` class is declared: what
 * follows `Order = `.
 *
 * ```ruby
 * Data.define(:id, :ship_to) do
 *   def initialize(id:, ship_to: nil) … end
 *   def self.from_hash(hash) … end
 *   def to_h … end
 * end
 * ```
 *
 * A `Data` value cannot change, and two values with equal members are
 * equal. The class keeps the declared properties only: a key of the JSON
 * object with no member is not read.
 */
export class RubyDataClass extends RubySnippet {
  // The comment above the declaration: Ruby's definition reads it here.
  description: string | undefined
  members: RubyDataMember[]
  symbols: RubyList<RubySymbol>
  block: RubyDoBlock

  constructor(
    { context, generatorKey, destinationPath, objectSchema, name }:
      RubyDataClassArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    const { properties, required = [] } = objectSchema

    this.description = objectSchema.description

    // Two keys can give one Ruby name (`user-id` and `user_id`), and a
    // class cannot have two members of one name.
    const names = new RubyNameScope()

    // `properties` is `null` on a nullable object with a `null` default.
    this.members = Object.entries(properties ?? {}).map(([key, property]) =>
      new RubyDataMember({
        context,
        destinationPath,
        key,
        name: names.claim(toMemberName(key)),
        property,
        // One class serves the request and the response. A `readOnly`
        // property is in responses only and a `writeOnly` one in requests
        // only, so neither can be required in the class.
        required: required.includes(key) && !property.isReadOnly() &&
          !property.isWriteOnly(),
      })
    )

    this.symbols = RubyList.toArguments(
      this.members.map((member) => new RubySymbol(member.name)),
    )

    this.block = new RubyDoBlock([
      new RubyDataInitializer(this.members),
      new RubyDataFromHash({ name, members: this.members }),
      new RubyDataToH(this.members),
    ])
  }

  override toString(): string {
    return `Data.define(${this.symbols}) ${this.block}`
  }
}

type RubyDataMemberArgs = {
  context: GenerateContextType
  destinationPath: string
  key: string
  /** The Ruby name: from `toMemberName`, and unique in its class. */
  name: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  required: boolean
}

/**
 * What the document says about one property: its key on the wire, the
 * name of its member, and its value. The three methods of the class each
 * render it in their own way.
 */
class RubyDataMember {
  key: string
  name: string
  required: boolean
  description: string | undefined
  value: RubyDataValue

  constructor(
    { context, destinationPath, key, name, property, required }:
      RubyDataMemberArgs,
  ) {
    this.key = key
    this.name = name
    this.required = required
    this.description = 'description' in property
      ? property.description
      : undefined

    this.value = toRubyDataValue({
      context,
      destinationPath,
      schema: property,
      required,
      subject: { json: `hash[${toStringLiteral(key)}]`, ruby: name },
    })
  }
}

/**
 * The method that makes a value, with the type of each member above it.
 * A member that can be absent has the default `nil`, so the caller gives
 * only the members that it has.
 */
class RubyDataInitializer {
  method: RubyMethod

  constructor(members: RubyDataMember[]) {
    this.method = new RubyMethod({
      name: 'initialize',
      documentation: RubyList.toLines(
        members.map((member) =>
          new RubyYardParam({
            name: member.name,
            type: member.value,
            description: member.description,
          })
        ),
      ),
      parameters: members.map((member) =>
        new RubyKeywordParameter({
          name: member.name,
          defaultValue: member.required ? undefined : 'nil',
        })
      ),
      // With no argument, `super` passes each parameter on.
      statements: ['super'],
    })
  }

  toString(): string {
    return `${this.method}`
  }
}

type RubyDataFromHashArgs = {
  name: string
  members: RubyDataMember[]
}

/** The method of the class that reads a JSON object. */
class RubyDataFromHash {
  method: RubyMethod

  constructor({ name, members }: RubyDataFromHashArgs) {
    this.method = new RubyMethod({
      name: `self.${FROM_HASH}`,
      documentation: RubyList.toLines([
        new RubyYardParam({
          name: 'hash',
          type: 'Hash',
          description: 'The JSON object, as JSON.parse reads it.',
        }),
        new RubyYardReturn({ type: name }),
      ]),
      parameters: ['hash'],
      statements: [
        new RubyCall({
          name: 'new',
          values: members.map((member) =>
            new RubyKeywordArgument({
              name: member.name,
              value: member.value.decode,
            })
          ),
        }),
      ],
    })
  }

  toString(): string {
    return `${this.method}`
  }
}

/**
 * The method of a value that writes its JSON object. `compact` leaves
 * out each member that is `nil`.
 */
class RubyDataToH {
  method: RubyMethod

  constructor(members: RubyDataMember[]) {
    this.method = new RubyMethod({
      name: TO_H,
      documentation: new RubyYardReturn({
        type: 'Hash',
        description: 'The JSON object, for JSON.generate.',
      }),
      statements: [new RubyDataCompactHash(members)],
    })
  }

  toString(): string {
    return `${this.method}`
  }
}

/** The hash of a JSON object, without the keys whose value is `nil`. */
class RubyDataCompactHash {
  hash: RubyHash

  constructor(members: RubyDataMember[]) {
    this.hash = new RubyHash(
      members.map((member) =>
        new RubyPair({ key: member.key, value: member.value.encode })
      ),
    )
  }

  toString(): string {
    return `${this.hash}.compact`
  }
}
