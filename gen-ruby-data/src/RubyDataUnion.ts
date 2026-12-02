import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasUnion } from '@skmtc/core/OasUnion'
import type { Stringable } from '@skmtc/core/Stringable'
import {
  RubyCase,
  RubyString,
  RubyTernary,
  RubyWhen,
} from '@skmtc/lang-ruby/RubyControl'
import {
  RubyGuarded,
  RubyHashRead,
  RubyInlineArguments,
  RubySend,
} from '@skmtc/lang-ruby/RubyExpression'
import { RubySnippet } from '@skmtc/lang-ruby/RubySnippet'
import { RubySymbol } from '@skmtc/lang-ruby/RubySymbol'
import {
  RubyYardHash,
  RubyYardNilable,
  RubyYardUnion,
} from '@skmtc/lang-ruby/RubyYard'
import { AS_JSON, type RubyDataSubject } from './base.ts'
import { toRubyDataValue } from './RubyData.ts'
import type { RubyDataNest } from './RubyDataClass.ts'
import { RubyDataPresence, type RubyDataValue } from './RubyDataConversion.ts'
import { RubyDataPlain } from './RubyDataScalars.ts'

type RubyDataUnionArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  destinationPath: string
  schema: OasUnion
  modifiers: Modifiers
  subject: RubyDataSubject
  nest: RubyDataNest | undefined
}

/**
 * A `oneOf` or an `anyOf`. Ruby has no type that is one of several
 * types.
 *
 * - When the mapping of a discriminator names members of the union, the
 *   value is read into the class of its member
 *   ({@link RubyDataTaggedUnion}).
 * - In any other case the JSON does not say which member a value is. The
 *   value is `Object`: it stays as `JSON.parse` read it, a hash, an array
 *   or a scalar. The caller reads it into the member it expects:
 *   `Cat.from_hash(pet)`. The members are not rendered, so a member that
 *   Ruby has no form for does not stop the run.
 */
export class RubyDataUnion extends RubySnippet {
  type = 'union' as const
  modifiers: Modifiers
  value: RubyDataTaggedUnion | RubyDataPlain
  decode: Stringable
  encode: Stringable
  converts: boolean

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      schema,
      modifiers,
      subject,
      nest,
    }: RubyDataUnionArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers

    const { key, entries } = new RubyDataDiscriminator(schema)

    this.value = entries.length === 0
      ? new RubyDataPlain({ context, modifiers, subject, name: 'Object' })
      : new RubyDataTaggedUnion({
        context,
        destinationPath,
        key,
        entries,
        modifiers,
        subject,
        nest,
      })

    this.decode = this.value.decode
    this.encode = this.value.encode
    this.converts = this.value.converts
  }

  override toString(): string {
    return `${this.value}`
  }
}

/** One entry of the mapping of a discriminator, with the member that it names. */
type RubyDataDiscriminatorEntry = {
  /** The discriminator value. */
  tag: string
  member: OasRef<'schema'>
}

/**
 * What the document says about the discriminator of a union: the
 * property that holds the value, and each entry of the mapping that
 * names a member of the union.
 *
 * It has no entry when the discriminator alone does not pick the member
 * (`isDiscriminable`), and when the union has no mapping. An entry that
 * names no member of the union is left out. A mapping names a model by
 * its pointer (`#/components/schemas/Cat`) or by its name (`Cat`).
 */
class RubyDataDiscriminator {
  key: string
  entries: RubyDataDiscriminatorEntry[]

  constructor(schema: OasUnion) {
    this.key = schema.discriminator?.propertyName ?? ''

    const mapping = schema.isDiscriminable()
      ? schema.discriminator?.mapping ?? {}
      : {}

    const members = schema.members.filter((member) => member.isRef())

    this.entries = Object.entries(mapping).flatMap(([tag, target]) =>
      members
        .filter((member) => [member.$ref, member.refName].includes(target))
        .slice(0, 1)
        .map((member) => ({ tag, member }))
    )
  }
}

type RubyDataTaggedUnionArgs = {
  context: GenerateContextType
  destinationPath: string
  /** The property that holds the discriminator value. */
  key: string
  entries: RubyDataDiscriminatorEntry[]
  modifiers: Modifiers
  subject: RubyDataSubject
  nest: RubyDataNest | undefined
}

/**
 * A union whose discriminator picks the member: the value is read into
 * the class that the mapping names for its discriminator value. A value
 * that the mapping does not have stays the hash, so a member that the
 * API adds later is read with no error. The YARD type lists the classes:
 * `Cat, Dog, Hash{String => Object}`.
 *
 * ```ruby
 * hash["pet"] && (case hash["pet"]["kind"] when "cat" then Cat.from_hash(hash["pet"]) else hash["pet"] end)
 * (pet.respond_to?(:as_json) ? pet.as_json : pet)
 * ```
 */
class RubyDataTaggedUnion extends RubySnippet {
  yard: RubyYardNilable
  decode: RubyGuarded
  encode: RubyTernary
  converts = true

  constructor(
    { context, destinationPath, key, entries, modifiers, subject, nest }:
      RubyDataTaggedUnionArgs,
  ) {
    super({ context })

    const variants = entries.map(({ tag, member }) =>
      new RubyDataVariant({
        context,
        destinationPath,
        tag,
        member,
        subject,
        nest,
      })
    )

    this.yard = new RubyYardNilable({
      type: new RubyYardUnion([
        ...variants.map(({ value }) => value),
        new RubyYardHash('Object'),
      ]),
      nilable: new RubyDataPresence(modifiers).nilable,
    })

    // The guard is there for a required value too: the discriminator is
    // read from the value, and a server can send `null`.
    this.decode = new RubyGuarded({
      subject: subject.json,
      nilable: true,
      value: new RubyCase({
        subject: new RubyHashRead({ receiver: subject.json, key }),
        branches: variants.map(({ branch }) => branch),
        fallback: subject.json,
      }),
    })

    this.encode = new RubyTernary({
      condition: new RubySend({
        subject: subject.ruby,
        method: 'respond_to?',
        arguments: new RubyInlineArguments([new RubySymbol(AS_JSON)]),
      }),
      whenTrue: new RubySend({ subject: subject.ruby, method: AS_JSON }),
      whenFalse: subject.ruby,
    })
  }

  override toString(): string {
    return `${this.yard}`
  }
}

type RubyDataVariantArgs = {
  context: GenerateContextType
  destinationPath: string
  /** The discriminator value. */
  tag: string
  member: OasRef<'schema'>
  subject: RubyDataSubject
  nest: RubyDataNest | undefined
}

/**
 * One member of a union with a discriminator: its value where the union
 * is written, and the branch that reads it for its discriminator value.
 */
class RubyDataVariant {
  value: RubyDataValue
  branch: RubyWhen

  constructor(
    { context, destinationPath, tag, member, subject, nest }:
      RubyDataVariantArgs,
  ) {
    this.value = toRubyDataValue({
      context,
      destinationPath,
      schema: member,
      required: true,
      // The union says whether the value can be `nil`, once for all members.
      nullable: false,
      subject,
      nest,
    })

    this.branch = new RubyWhen({
      value: new RubyString(tag),
      result: this.value.decode,
    })
  }
}
