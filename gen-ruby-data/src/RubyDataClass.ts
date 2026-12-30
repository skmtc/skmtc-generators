import { List } from '@skmtc/core/List'
import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { isNothing, type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { Stringable } from '@skmtc/core/Stringable'
import {
  RubyArguments,
  RubyCall,
  RubyKeywordArgument,
} from '@skmtc/lang-ruby/RubyArguments'
import { RubyConstantRef, RubyTopConstant } from '@skmtc/lang-ruby/RubyConstant'
import { RubyString, RubyTernary } from '@skmtc/lang-ruby/RubyControl'
import { RubyDoBlock } from '@skmtc/lang-ruby/RubyDoBlock'
import {
  RubyHashRead,
  RubyInlineArguments,
  RubyLocal,
  RubyNil,
  RubySend,
} from '@skmtc/lang-ruby/RubyExpression'
import { RubyHash, RubyPair } from '@skmtc/lang-ruby/RubyHash'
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
import {
  ADDITIONAL_PROPERTIES,
  AS_JSON,
  FROM_HASH,
  OMIT,
  OMIT_PATH,
  RESERVED_MEMBERS,
  TO_JSON,
  VALUE,
} from './base.ts'
import { toRubyDataValue } from './RubyData.ts'
import {
  RubyDataElements,
  RubyDataPresence,
  type RubyDataValue,
} from './RubyDataConversion.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type RubyDataClassArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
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
 * equal. `Data#to_h` stays as Ruby has it: the members by their names.
 *
 * A class with `additionalProperties` beside its properties has one more
 * member, which holds each key of the JSON object that is not a property
 * ({@link RubyDataAdditionalMember}). Any other class does not read such
 * a key.
 *
 * `Data` requires each member, so `initialize` is written only for a
 * class with a member that the caller can leave out.

 */
export class RubyDataClass extends RubySnippet {
  // The comment above the declaration: Ruby's definition reads it here.
  description: Maybe<RubyDataClassDocumentation>
  data: RubyTopConstant
  symbols: List<RubySymbol>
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

    const { properties, required } = objectSchema

    this.data = new RubyTopConstant('Data')

    // Two keys can give one Ruby name (`user-id` and `user_id`), and a
    // class cannot have two members of one name.
    const names = new RubyNameScope(RESERVED_MEMBERS)

    const members = Object.entries(properties).map(([key, property]) =>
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
      })
    )

    const additional: Maybe<RubyDataAdditionalMember> = objectSchema
      .additionalProperties
      .map((schema) =>
        new RubyDataAdditionalMember({
          context,
          generatorKey,
          destinationPath,
          name: names.claim(ADDITIONAL_PROPERTIES),
          schema,
          keys: members.map(({ key }) => key),
        })
      )

    const fields = additional
      .map((member): RubyDataField[] => [...members, member])
      .valueOr(members)

    this.description = new Present(
      new RubyDataClassDocumentation({
        description: objectSchema.description,
        fields,
      }),
    )

    this.symbols = new List(
      fields.map((field) => new RubySymbol(field.name)),
    )

    this.block = new RubyDoBlock([
      fields.every((field) => field.required)
        ? nothing
        : new RubyDataInitializer(fields),
      new RubyDataFromHash({ name, fields }),
      new RubyDataAsJson({ members, additional }),
      new RubyDataToJson(),
    ])

    this.register({ imports: ['json'], destinationPath })
  }

  override toString(): string {
    return `${this.data}.define(${this.symbols}) ${this.block}`
  }
}

/**
 * What each consumer of a member reads: the comment of the class, its
 * symbols, `initialize` and `from_hash`.
 */
type RubyDataField = {
  /** The Ruby name: unique in its class. */
  name: string
  /** Whether the caller of `new` must give the member. */
  required: boolean
  description: Maybe<string>
  value: RubyDataValue
  /** What `from_hash` gives the member. */
  read: Stringable
  /** The keyword of `initialize`. */
  parameter: RubyKeywordParameter
}

type RubyDataMemberArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  key: string
  /** The Ruby name: unique in its class. */
  name: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  required: boolean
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
  description: Maybe<string>
  value: RubyDataValue
  absence: RubyDataAbsence
  read: RubyDataRead
  parameter: RubyKeywordParameter

  constructor(
    { context, destinationPath, key, name, property, required }:
      RubyDataMemberArgs,
  ) {
    this.key = key
    this.name = name
    this.required = required
    // A custom value has no description.
    this.description = 'description' in property ? property.description : nothing

    this.value = toRubyDataValue({
      context,
      destinationPath,
      schema: property,
      required,
      subject: {
        json: new RubyHashRead({ receiver: new RubyLocal('hash'), key }),
        ruby: new RubyLocal(name),
      },
    })

    // A component can say `nullable` itself, and a `$ref` to it has no
    // keyword of its own. The parser makes an inline object or enum a
    // component, with its `nullable`.
    const target = property.isRef() ? context.resolveSchemaRefOnce(property) : property

    this.absence = new RubyDataAbsence({
      context,
      destinationPath,
      required,
      nullable: ('nullable' in property && property.nullable) ||
        ('nullable' in target && target.nullable),
    })

    this.read = new RubyDataRead({
      key,
      decode: this.value.decode,
      absence: this.absence,
    })

    this.parameter = new RubyKeywordParameter({
      name,
      defaultValue: this.absence.defaultValue,
    })
  }
}

type RubyDataReadArgs = {
  key: string
  /** The value of the key, changed to its Ruby form. */
  decode: Stringable
  absence: RubyDataAbsence
}

/**
 * What `from_hash` gives a member. A member with the default `OMIT` gets
 * `OMIT` when the key is absent, so `as_json` leaves the key out again:
 * a model read from a response can be sent back as it is.
 *
 * ```ruby
 * note: (hash.key?("note") ? hash["note"] : OMIT)
 * ```
 */
class RubyDataRead {
  value: RubyTernary | Stringable

  constructor({ key, decode, absence }: RubyDataReadArgs) {
    this.value = absence.omit
      .map((omit) =>
        new RubyTernary({
          condition: new RubySend({
            subject: new RubyLocal('hash'),
            method: 'key?',
            arguments: new Present(
              new RubyInlineArguments([new RubyString(key)]),
            ),
          }),
          whenTrue: decode,
          whenFalse: omit,
        })
      )
      .valueOr(decode)
  }

  toString(): string {
    return `${this.value}`
  }
}

type RubyDataAbsenceArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  required: boolean
  /** Whether the property says `nullable` where it is declared. */
  nullable: boolean
}

/**
 * What a member holds when the caller of `new` does not give it.
 *
 * - A member that the document requires has no default.
 * - A member that can be absent has `nil`, and `as_json` leaves out a
 *   member that is `nil`.
 * - A member that can be absent and can be `null` has `OMIT`. `as_json`
 *   then leaves it out, and writes a `nil` that the caller gave as
 *   `null`. So a request can clear a value.
 */
class RubyDataAbsence {
  /** `OMIT`, when it is the default. */
  omit: Maybe<RubyDataOmit>
  /** `nothing` for a member that the document requires. */
  defaultValue: Maybe<RubyDataOmit | RubyNil>

  constructor(
    { context, destinationPath, required, nullable }: RubyDataAbsenceArgs,
  ) {
    this.omit = !required && nullable
      ? new RubyDataOmit({ context, destinationPath })
      : nothing

    this.defaultValue = required
      ? nothing
      : this.omit.or(new Present(new RubyNil()))
  }
}

type RubyDataOmitArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
}

/**
 * The hand-written constant `OMIT`, as a model reads it. It registers
 * the file of the constant, which Ruby loads on the first read.
 */
class RubyDataOmit extends RubySnippet {
  name: RubyConstantRef

  constructor({ context, destinationPath }: RubyDataOmitArgs) {
    super({ context })

    this.name = new RubyConstantRef({
      name: OMIT,
      path: OMIT_PATH,
      from: destinationPath,
    })

    this.register({
      imports: [{ path: OMIT_PATH, name: OMIT }],
      destinationPath,
    })
  }

  override toString(): string {
    return `${this.name}`
  }
}

type RubyDataAdditionalMemberArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  destinationPath: WorkspacePath
  /** The Ruby name: unique in its class. */
  name: string
  /** The schema of each value. */
  schema: OasSchema | OasRef<'schema'>
  /** The keys of the properties, which are not a part of this member. */
  keys: string[]
}

/**
 * The member that holds each key of the JSON object that is not a
 * property, for an object with `additionalProperties` beside its
 * properties: `additional_properties`, a `Hash{String => Integer}`.
 *
 * ```ruby
 * additional_properties: hash.except("id", "name")
 * ```
 *
 * `as_json` writes these keys first, so a property replaces a key of
 * the same name.
 */
class RubyDataAdditionalMember {
  name: string
  required = false
  description = new Present(
    'The keys of the JSON object that are not a property.',
  )
  value: RubyDataAdditional
  read: Stringable
  parameter: RubyKeywordParameter

  constructor(args: RubyDataAdditionalMemberArgs) {
    this.name = args.name
    this.value = new RubyDataAdditional(args)
    this.read = this.value.decode

    // The caller of `new` gives the other keys only when it has some.
    this.parameter = new RubyKeywordParameter({
      name: args.name,
      defaultValue: new Present(new RubyHash([])),
    })
  }
}

/**
 * The value of {@link RubyDataAdditionalMember}: its YARD type, and the
 * two expressions that change it between its JSON form and its Ruby
 * form. Each value is changed when it has two forms, as in a map.
 */
class RubyDataAdditional extends RubySnippet {
  values: RubyDataValue
  yard: RubyYardHash
  decode: Stringable
  encode: Stringable
  converts: boolean

  constructor(
    { context, generatorKey, destinationPath, name, schema, keys }:
      RubyDataAdditionalMemberArgs,
  ) {
    super({ context, generatorKey })

    this.values = toRubyDataValue({
      context,
      destinationPath,
      schema,
      required: true,
      subject: VALUE,
      inPlace: [],
    })

    this.yard = new RubyYardHash(this.values)

    const elements = new RubyDataElements({
      subject: {
        json: new RubySend({
          subject: new RubyLocal('hash'),
          method: 'except',
          arguments: new Present(
            new RubyInlineArguments(keys.map((key) => new RubyString(key))),
          ),
        }),
        ruby: new RubyLocal(name),
      },
      presence: new RubyDataPresence({ required: true, nullable: false }),
      method: 'transform_values',
      elementSubject: VALUE,
      element: this.values,
      empty: nothing,
    })

    this.decode = elements.decode
    this.encode = elements.encode
    this.converts = elements.converts
  }

  override toString(): string {
    return `${this.yard}`
  }
}

type RubyDataClassDocumentationArgs = {
  description: Maybe<string>
  fields: RubyDataField[]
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
  paragraphs: List

  constructor({ description, fields }: RubyDataClassDocumentationArgs) {
    const attributes = new List(
      fields.map((field) =>
        new RubyYardAttribute({
          name: field.name,
          type: field.value,
          description: field.description,
        })
      ),
      '\n',
    )

    this.paragraphs = new List<Stringable>([description, attributes], '\n\n')
  }

  toString(): string {
    return `${this.paragraphs}`
  }
}

/**
 * The method that makes a value. A member that can be absent has a
 * default, so the caller gives only the members that it has. The members
 * that the caller must give come first.
 */
class RubyDataInitializer {
  method: RubyMethod

  constructor(fields: RubyDataField[]) {
    this.method = new RubyMethod({
      name: 'initialize',
      documentation: nothing,
      parameters: [
        ...fields.filter((field) => field.required),
        ...fields.filter((field) => !field.required),
      ].map(({ parameter }) => parameter),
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
  fields: RubyDataField[]
}

/** The method of the class that reads a JSON object. */
class RubyDataFromHash {
  method: RubyMethod

  constructor({ name, fields }: RubyDataFromHashArgs) {
    this.method = new RubyMethod({
      name: FROM_HASH,
      singleton: true,
      documentation: new Present(
        new List([
          new RubyYardParam({
            name: 'hash',
            type: new RubyYardHash('Object'),
            description: new Present('The JSON object, as JSON.parse reads it.'),
          }),
          new RubyYardReturn({ type: name, description: nothing }),
        ], '\n'),
      ),
      parameters: [new RubyLocal('hash')],
      statements: [
        new RubyCall({
          name: 'new',
          arguments: new RubyArguments(
            fields.map((field) =>
              new RubyKeywordArgument({
                name: field.name,
                value: field.read,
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

type RubyDataJsonArgs = {
  members: RubyDataMember[]
  additional: Maybe<RubyDataAdditionalMember>
}

/**
 * The method of a value that gives its JSON object, with the keys of the
 * document.
 */
class RubyDataAsJson {
  method: RubyMethod

  constructor(args: RubyDataJsonArgs) {
    this.method = new RubyMethod({
      name: AS_JSON,
      documentation: new Present(
        new RubyYardReturn({
          type: new RubyYardHash('Object'),
          description: new Present(
            'The JSON object, with the keys of the document.',
          ),
        }),
      ),
      // `JSON.generate` and Rails both pass arguments, which are not read.
      parameters: [new RubySplat()],
      statements: [new RubyDataJsonObject(args)],
    })
  }

  toString(): string {
    return `${this.method}`
  }
}

/**
 * The hash of a JSON object: up to four hashes, merged in this order.
 *
 * 1. The keys that are not a property, for a class that has them.
 * 2. The members that the document requires. One that is `nil` is sent
 *    as `null`.
 * 3. The members that can be absent. One that is `nil` is left out.
 * 4. Each member that can be absent and can be `null`
 *    ({@link RubyDataOmittablePair}).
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
  /** The first hash, or the first hash with the others merged into it. */
  value: Stringable

  constructor({ members, additional }: RubyDataJsonArgs) {
    const required = members.filter((member) => member.required)

    const optional = members.filter((member) =>
      !member.required && member.absence.omit.isNothing()
    )

    const [head = new RubyHash([]), ...rest] = [
      additional.map(({ value }) => value.encode),
      required.length === 0 ? nothing : new RubyDataPairs(required),
      optional.length === 0 ? nothing : new RubySend({
        subject: new RubyDataPairs(optional),
        method: 'compact',
        arguments: nothing,
      }),
      ...members
        .filter((member) => !member.absence.omit.isNothing())
        .map((member) => new RubyDataOmittablePair(member)),
    ].filter((hash) => !isNothing(hash))

    this.value = rest.length === 0 ? head : new RubySend({
      subject: head,
      method: 'merge',
      arguments: new Present(new RubyArguments(rest)),
    })
  }

  toString(): string {
    return `${this.value}`
  }
}

/** The members of one hash of a JSON object, by the keys of the document. */
class RubyDataPairs {
  hash: RubyHash

  constructor(members: RubyDataMember[]) {
    this.hash = new RubyHash(
      members.map((member) =>
        new RubyPair({ key: member.key, value: member.value.encode })
      ),
    )
  }

  toString(): string {
    return `${this.hash}`
  }
}

/**
 * The hash of one member that can be absent and can be `null`: empty
 * when the member holds `OMIT`, and the pair in any other case, so a
 * `nil` is sent as `null`.
 *
 * ```ruby
 * (note.equal?(OMIT) ? {} : {
 *   "note" => note
 * })
 * ```
 */
class RubyDataOmittablePair {
  choice: RubyTernary

  constructor(member: RubyDataMember) {
    this.choice = new RubyTernary({
      condition: new RubySend({
        subject: new RubyLocal(member.name),
        method: 'equal?',
        arguments: new Present(
          new RubyInlineArguments([member.absence.omit]),
        ),
      }),
      whenTrue: new RubyHash([]),
      whenFalse: new RubyDataPairs([member]),
    })
  }

  toString(): string {
    return `${this.choice}`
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
      documentation: new Present(
        new RubyYardReturn({
          type: 'String',
          description: new Present('The JSON text.'),
        }),
      ),
      parameters: [new RubySplat('args')],
      statements: [
        new RubySend({
          subject: new RubyLocal(AS_JSON),
          method: TO_JSON,
          arguments: new Present(
            new RubyInlineArguments([new RubySplat('args')]),
          ),
        }),
      ],
    })
  }

  toString(): string {
    return `${this.method}`
  }
}
