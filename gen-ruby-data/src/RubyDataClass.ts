import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { StackTrail } from '@skmtc/core/StackTrail'
import type { Stringable } from '@skmtc/core/Stringable'
import {
  RubyArguments,
  RubyCall,
  RubyKeywordArgument,
} from '@skmtc/lang-ruby/RubyArguments'
import { RubyDoBlock } from '@skmtc/lang-ruby/RubyDoBlock'
import {
  RubyAssignment,
  RubyHashRead,
  RubyInlineArguments,
  RubyLocal,
  RubyNil,
  RubySend,
} from '@skmtc/lang-ruby/RubyExpression'
import { RubyHash, RubyPair } from '@skmtc/lang-ruby/RubyHash'
import { RubyComment } from '@skmtc/lang-ruby/RubyComment'
import { RubyTopConstant } from '@skmtc/lang-ruby/RubyConstant'
import { RubyLateList, RubyList } from '@skmtc/lang-ruby/RubyList'
import {
  RubyKeywordParameter,
  RubyMethod,
  RubySplat,
  RubySuper,
} from '@skmtc/lang-ruby/RubyMethod'
import { RubyName } from '@skmtc/lang-ruby/RubyName'
import { RubyNameScope } from '@skmtc/lang-ruby/RubyNameScope'
import { RubySnippet } from '@skmtc/lang-ruby/RubySnippet'
import { RubySymbol } from '@skmtc/lang-ruby/RubySymbol'
import {
  RubyYardAttribute,
  RubyYardHash,
  RubyYardParam,
  RubyYardReturn,
} from '@skmtc/lang-ruby/RubyYard'
import { AS_JSON, FROM_HASH, RESERVED_MEMBERS, TO_JSON } from './base.ts'
import { toRubyDataValue } from './RubyData.ts'
import type { RubyDataValue } from './RubyDataConversion.ts'
import type { RubyDataNestedClass } from './RubyDataObject.ts'

type RubyDataClassArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  generatorKey: GeneratorKey
  /** The constant that holds the class, as the code of the file reads it. */
  name: Stringable
}

/**
 * An object with properties, as its `Data` class is declared: what
 * follows `Order = `.
 *
 * ```ruby
 * ::Data.define(:id, :ship_to) do
 *   def initialize(id:, ship_to: nil) … end
 *   def self.from_hash(hash) … end
 *   def as_json(*) … end
 *   def to_json(*args) … end
 * end
 * ```
 *
 * A `Data` value cannot change, and two values with equal members are
 * equal. The class keeps the declared properties only: a key of the JSON
 * object with no member is not read. `Data#to_h` stays as Ruby has it:
 * the members by their names.
 *
 * The classes of the inline objects of its members follow the class
 * ({@link RubyDataNest}).
 */
export class RubyDataClass extends RubySnippet {
  // The comment above the declaration: Ruby's definition reads it here.
  description: RubyDataClassDocumentation
  data: RubyTopConstant
  symbols: RubyList<RubySymbol>
  block: RubyDoBlock
  nest: RubyDataNest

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

    this.data = new RubyTopConstant('Data')
    this.nest = new RubyDataNest({ name, stackTrail: objectSchema.stackTrail })

    // Two keys can give one Ruby name (`user-id` and `user_id`), and a
    // class cannot have two members of one name.
    const names = new RubyNameScope(RESERVED_MEMBERS)

    // `properties` is `null` on a nullable object with a `null` default.
    const members = Object.entries(properties ?? {}).map(([key, property]) =>
      new RubyDataMember({
        context,
        destinationPath,
        key,
        name: names.claim(new RubyName(key).toMember()),
        property,
        // One class serves the request and the response. A `readOnly`
        // property is in responses only and a `writeOnly` one in requests
        // only, so neither can be required in the class.
        required: required.includes(key) && !property.isReadOnly() &&
          !property.isWriteOnly(),
        nest: this.nest,
      })
    )

    this.description = new RubyDataClassDocumentation({
      description: objectSchema.description,
      members,
    })

    this.symbols = RubyList.toArguments(
      members.map((member) => new RubySymbol(member.name)),
    )

    this.block = new RubyDoBlock([
      new RubyDataInitializer(members),
      new RubyDataFromHash({ name, members }),
      new RubyDataAsJson(members),
      new RubyDataToJson(),
    ])

    this.register({ imports: ['json'], destinationPath })
  }

  override toString(): string {
    return `${this.data}.define(${this.symbols}) ${this.block}${this.nest}`
  }
}

type RubyDataNestArgs = {
  name: Stringable
  stackTrail: StackTrail
}

/**
 * The classes of the inline objects that a class holds, which follow the
 * class in its file. Each one is added when a member reaches it
 * (`RubyDataNestedClass`), so the list is complete when the file
 * renders.
 */
export class RubyDataNest {
  /** The class that holds them, as the code of the file reads it. */
  name: Stringable
  /** The place of that class in the document. */
  stackTrail: StackTrail
  /** The names of the classes that it has. */
  names: Set<string> = new Set()
  declarations: RubyDataNestedDeclaration[] = []
  list: RubyLateList<RubyDataNestedDeclaration>

  constructor({ name, stackTrail }: RubyDataNestArgs) {
    this.name = name
    this.stackTrail = stackTrail
    this.list = new RubyLateList(this.declarations, { separator: '' })
  }

  /**
   * Adds a class, unless the holder has one of its name: two members can
   * reach one schema through a model with no class.
   */
  add(name: string, nested: RubyDataNestedClass): void {
    if (!this.names.has(name)) {
      this.names.add(name)
      this.declarations.push(new RubyDataNestedDeclaration(nested))
    }
  }

  toString(): string {
    return `${this.list}`
  }
}

/** The declaration of one class that another class holds, below that class. */
class RubyDataNestedDeclaration {
  comment: RubyComment
  assignment: RubyAssignment

  constructor(nested: RubyDataNestedClass) {
    this.comment = new RubyComment(nested.value.description)

    this.assignment = new RubyAssignment({
      target: nested.name,
      value: nested.value,
    })
  }

  toString(): string {
    return `

${this.comment}${this.assignment}`
  }
}

type RubyDataMemberArgs = {
  context: GenerateContextType
  destinationPath: string
  key: string
  /** The Ruby name: unique in its class. */
  name: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  required: boolean
  nest: RubyDataNest
}

/**
 * What the document says about one property: its key on the wire, the
 * name of its member, and its value. The comment and the methods of the
 * class each render it in their own way.
 */
class RubyDataMember {
  key: string
  name: string
  required: boolean
  description: string | undefined
  value: RubyDataValue

  constructor(
    { context, destinationPath, key, name, property, required, nest }:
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
      subject: {
        json: new RubyHashRead({ receiver: new RubyLocal('hash'), key }),
        ruby: new RubyLocal(name),
      },
      nest,
    })
  }
}

type RubyDataClassDocumentationArgs = {
  description: string | undefined
  members: RubyDataMember[]
}

/**
 * The comment above a class: what the schema says, and the type of each
 * member.
 *
 * ```ruby
 * # An order.
 * #
 * # @!attribute [r] id
 * #   @return [String] The id of the order.
 * ```
 */
class RubyDataClassDocumentation {
  parts: RubyList

  constructor({ description, members }: RubyDataClassDocumentationArgs) {
    this.parts = RubyList.toParagraphs([
      description,
      RubyList.toLines(
        members.map((member) =>
          new RubyYardAttribute({
            name: member.name,
            type: member.value,
            description: member.description,
          })
        ),
      ),
    ])
  }

  toString(): string {
    return `${this.parts}`
  }
}

/**
 * The method that makes a value. A member that can be absent has the
 * default `nil`, so the caller gives only the members that it has. The
 * members that the caller must give come first.
 */
class RubyDataInitializer {
  method: RubyMethod

  constructor(members: RubyDataMember[]) {
    this.method = new RubyMethod({
      name: 'initialize',
      parameters: [
        ...members
          .filter((member) => member.required)
          .map(({ name }) => new RubyKeywordParameter({ name })),
        ...members
          .filter((member) => !member.required)
          .map(({ name }) =>
            new RubyKeywordParameter({ name, defaultValue: new RubyNil() })
          ),
      ],
      // With no argument, `super` passes each parameter on.
      statements: [new RubySuper()],
    })
  }

  toString(): string {
    return `${this.method}`
  }
}

type RubyDataFromHashArgs = {
  name: Stringable
  members: RubyDataMember[]
}

/** The method of the class that reads a JSON object. */
class RubyDataFromHash {
  method: RubyMethod

  constructor({ name, members }: RubyDataFromHashArgs) {
    this.method = new RubyMethod({
      name: FROM_HASH,
      singleton: true,
      documentation: RubyList.toLines([
        new RubyYardParam({
          name: 'hash',
          type: new RubyYardHash('Object'),
          description: 'The JSON object, as JSON.parse reads it.',
        }),
        new RubyYardReturn({ type: name }),
      ]),
      parameters: [new RubyLocal('hash')],
      statements: [
        new RubyCall({
          name: 'new',
          arguments: new RubyArguments(
            members.map((member) =>
              new RubyKeywordArgument({
                name: member.name,
                value: member.value.decode,
              })
            ),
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
 * The method of a value that gives its JSON object, with the keys of the
 * document.
 */
class RubyDataAsJson {
  method: RubyMethod

  constructor(members: RubyDataMember[]) {
    this.method = new RubyMethod({
      name: AS_JSON,
      documentation: new RubyYardReturn({
        type: new RubyYardHash('Object'),
        description: 'The JSON object, with the keys of the document.',
      }),
      // `JSON.generate` and Rails both pass arguments, which are not read.
      parameters: [new RubySplat()],
      statements: [new RubyDataJsonObject(members)],
    })
  }

  toString(): string {
    return `${this.method}`
  }
}

/**
 * The hash of a JSON object. A member that the document requires is
 * always written, so one that is `nil` is sent as `null`. Any other
 * member that is `nil` is left out.
 *
 * ```ruby
 * {
 *   "id" => id
 * }.merge(
 *   {
 *     "notes" => notes
 *   }.compact
 * )
 * ```
 */
class RubyDataJsonObject {
  value: RubyHash | RubySend

  constructor(members: RubyDataMember[]) {
    const required = new RubyHash(
      members.filter((member) => member.required).map((member) =>
        new RubyPair({ key: member.key, value: member.value.encode })
      ),
    )

    const optional = new RubySend({
      subject: new RubyHash(
        members.filter((member) => !member.required).map((member) =>
          new RubyPair({ key: member.key, value: member.value.encode })
        ),
      ),
      method: 'compact',
    })

    this.value = members.every((member) => member.required)
      ? required
      : members.some((member) => member.required)
      ? new RubySend({
        subject: required,
        method: 'merge',
        arguments: new RubyArguments([optional]),
      })
      : optional
  }

  toString(): string {
    return `${this.value}`
  }
}

/**
 * The method of a value that gives its JSON text. `JSON.generate` calls
 * it, so a value in a hash or in an array is written as its JSON object.
 */
class RubyDataToJson {
  method: RubyMethod

  constructor() {
    this.method = new RubyMethod({
      name: TO_JSON,
      documentation: new RubyYardReturn({
        type: 'String',
        description: 'The JSON text.',
      }),
      parameters: [new RubySplat('args')],
      statements: [
        new RubySend({
          subject: new RubyLocal(AS_JSON),
          method: TO_JSON,
          arguments: new RubyInlineArguments([new RubySplat('args')]),
        }),
      ],
    })
  }

  toString(): string {
    return `${this.method}`
  }
}
