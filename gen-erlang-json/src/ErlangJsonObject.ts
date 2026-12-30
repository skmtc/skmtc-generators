import { List } from '@skmtc/core/List'
import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { Stringable } from '@skmtc/core/Stringable'
import {
  ErlangAssociation,
  ErlangExactAssociation,
} from '@skmtc/lang-erlang/ErlangAssociation'
import { ErlangAtom } from '@skmtc/lang-erlang/ErlangAtom'
import { ErlangBinary } from '@skmtc/lang-erlang/ErlangBinary'
import { ErlangClause } from '@skmtc/lang-erlang/ErlangClause'
import { ErlangComment } from '@skmtc/lang-erlang/ErlangComment'
import { ErlangFun } from '@skmtc/lang-erlang/ErlangFun'
import { ErlangIndented } from '@skmtc/lang-erlang/ErlangIndented'
import { ErlangLocalType } from '@skmtc/lang-erlang/ErlangLocalType'
import { ErlangMap, ErlangMapUpdate } from '@skmtc/lang-erlang/ErlangMap'
import { ErlangSnippet } from '@skmtc/lang-erlang/ErlangSnippet'
import { ErlangVariable } from '@skmtc/lang-erlang/ErlangVariable'
import { type ErlangJsonValue, toErlangJsonValue } from './ErlangJson.ts'
import type { ErlangJsonDecoder } from './ErlangJsonDecoder.ts'
import { ErlangJsonNull, ErlangJsonNullable } from './ErlangJsonNullable.ts'
import { ErlangJsonPass, ErlangJsonUnknown } from './ErlangJsonScalars.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ErlangJsonObjectArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
  /** The variable that holds the JSON value. */
  subject: Stringable
  depth: number
}

/**
 * An object: a map, with an atom for the key of each property.
 *
 * ```erlang
 * #{
 *     %% The id of the order.
 *     id := binary(),
 *     notes => binary() | null,
 *     binary() => integer()
 * }
 * ```
 *
 * An object schema has four forms. Its properties are atom keys. Its
 * `additionalProperties` are binary keys, after them. With both it has
 * both. With neither it is a map of any JSON value by binary keys, which
 * is what `json:decode/1` gives. `additionalProperties: false` is read as
 * no `additionalProperties`.
 *
 * `json:decode/1` gives a map with binary keys. With properties, the
 * decoder is a fold that makes the map with atom keys, and a match on
 * the required keys. With `additionalProperties` only, each value is read
 * by its decoder.
 */
export class ErlangJsonObject extends ErlangSnippet {
  type = 'object' as const
  // The two fields of the TypeSystemObject contract that peers read.
  objectProperties: Maybe<ErlangJsonFields>
  recordProperties: Maybe<ErlangJsonRecord>
  modifiers: Modifiers
  value: ErlangMap
  null: ErlangJsonNull
  decoder: ErlangJsonNullable

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      objectSchema,
      modifiers,
      subject,
      depth,
    }: ErlangJsonObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.modifiers = modifiers
    this.null = new ErlangJsonNull(modifiers)

    const hasProperties = !isEmpty(objectSchema.properties)
    const otherKeys = new ErlangJsonOtherKeys({ objectSchema, hasProperties })

    const scope = { context, generatorKey, destinationPath, subject, depth }

    const record = new ErlangJsonRecord({ ...scope, schema: otherKeys.schema })

    const others: Maybe<ErlangJsonRecord> = otherKeys.allowed ? new Present(record) : nothing

    const properties: Maybe<ErlangJsonFields> = hasProperties
      ? new Present(
        new ErlangJsonFields({
          ...scope,
          objectSchema,
          rest: others
            .map(({ clause }) => clause)
            .valueOrElse(() => new ErlangJsonSkipClause({ depth })),
        }),
      )
      : nothing

    this.recordProperties = others
    this.objectProperties = properties

    this.value = new ErlangMap([
      ...properties.map(({ fields }) => fields).valueOr([]),
      others,
    ])

    this.decoder = new ErlangJsonNullable({
      subject,
      modifiers,
      decoder: properties.map(({ decoder }) => decoder).valueOr(record.decoder),
    })
  }

  override toString(): string {
    return `${this.value}${this.null}`
  }
}

type ErlangJsonOtherKeysArgs = {
  objectSchema: OasObject
  /** The object names one property or more. */
  hasProperties: boolean
}

/**
 * What an object schema says about a key that is no property.
 *
 * | `additionalProperties` | A key that is no property |
 * |---|---|
 * | a schema | allowed, and its value has that schema |
 * | `true` | allowed, with any value |
 * | `false`, or absent | allowed, with any value, when the object names no property |
 */
class ErlangJsonOtherKeys {
  /** The object can have a key that is no property. */
  allowed: boolean
  /** The schema of the value of such a key, when the document gives one. */
  schema: Maybe<OasSchema | OasRef<'schema'>>

  constructor({ objectSchema, hasProperties }: ErlangJsonOtherKeysArgs) {
    this.schema = objectSchema.additionalProperties

    // An object that names no property is a map of any value.
    this.allowed = !this.schema.isNothing() || !hasProperties
  }
}

type ErlangJsonFieldsArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  objectSchema: OasObject
  /** The last clause of the fold: what happens to a key that is no property. */
  rest: Stringable
  /** The variable that holds the JSON value. */
  subject: Stringable
  depth: number
}

/**
 * What the properties of an object give: one field of the map type for
 * each, and the fold that reads them.
 */
class ErlangJsonFields {
  fields: ErlangJsonField[]
  // The type of each property by its key: the contract that peers read.
  properties: Record<string, ErlangJsonValue>
  decoder: ErlangJsonFold | ErlangJsonRequired

  constructor(
    { context, destinationPath, objectSchema, rest, subject, depth }:
      ErlangJsonFieldsArgs,
  ) {
    const { properties, required } = objectSchema

    this.fields = Object.entries(properties).map(([key, property]) =>
      new ErlangJsonField({
        context,
        destinationPath,
        key,
        property,
        depth,
        // One type serves the request and the response. A `readOnly`
        // property is in responses only and a `writeOnly` one in requests
        // only, so neither can be required in the type.
        required: required.includes(key) && !property.isReadOnly() &&
          !property.isWriteOnly(),
      })
    )

    this.properties = Object.fromEntries(
      this.fields.map((field) => [field.name, field.value]),
    )

    const fold = new ErlangJsonFold({
      subject,
      clauses: [...this.fields.map((field) => field.clause), rest],
    })

    const keys = this.fields.flatMap((field) => field.required)

    this.decoder = keys.length === 0
      ? fold
      : new ErlangJsonRequired({ keys, decoder: fold })
  }
}

type ErlangJsonFieldArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  key: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  required: boolean
  depth: number
}

/**
 * One property. As a field of a map type, it is its description as a
 * comment, its key as an atom, and its type: `:=` is a key that the map
 * must have, and `=>` is one that it can have. Its `clause` is the clause
 * of the fold that puts its value under the atom of the key.
 */
class ErlangJsonField {
  name: string
  comment: ErlangComment
  value: ErlangJsonValue
  association: ErlangAssociation | ErlangExactAssociation
  /** The key as a pattern that a map must have, when the property is required: `id := _`. */
  required: ErlangExactAssociation[]
  clause: ErlangClause

  constructor(
    { context, destinationPath, key, property, required, depth }:
      ErlangJsonFieldArgs,
  ) {
    const atom = new ErlangAtom(key)
    const variable = new ErlangVariable({ name: 'Value', depth })
    const map = new ErlangVariable({ name: 'Map', depth })

    this.name = key

    // A custom value has no description.
    this.comment = new ErlangComment('description' in property ? property.description : nothing)

    this.value = toErlangJsonValue({
      destinationPath,
      schema: property,
      required,
      context,
      subject: variable,
      depth: depth + 1,
    })

    this.association = required
      ? new ErlangExactAssociation({ key: atom, value: this.value })
      : new ErlangAssociation({ key: atom, value: this.value })

    this.required = required
      ? [new ErlangExactAssociation({ key: atom, value: '_' })]
      : []

    this.clause = new ErlangClause({
      head: new ErlangJsonFoldHead({
        key: new ErlangBinary(key),
        value: variable,
        map,
      }),
      body: new ErlangMapUpdate({
        map,
        association: new ErlangAssociation({
          key: atom,
          value: this.value.decoder,
        }),
      }),
    })
  }

  toString(): string {
    return `${this.comment}${this.association}`
  }
}

type ErlangJsonRecordArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The schema of each value, when the document gives one. */
  schema: Maybe<OasSchema | OasRef<'schema'>>
  generatorKey: GeneratorKey
  /** The variable that holds the JSON value. */
  subject: Stringable
  depth: number
}

/**
 * The `additionalProperties` of an object. As a field of a map type, it
 * is any binary key with a value of one type (`binary() => integer()`).
 * `additionalProperties: true` says nothing about the values.
 *
 * Its `clause` is the last clause of a fold for an object that has
 * properties also: any other key stays, as a binary. Its `decoder` reads
 * an object with no property.
 */
class ErlangJsonRecord extends ErlangSnippet {
  value: ErlangJsonValue
  association: ErlangAssociation
  clause: ErlangClause
  decoder: ErlangJsonDecoder

  constructor(
    { context, generatorKey, destinationPath, schema, subject, depth }:
      ErlangJsonRecordArgs,
  ) {
    super({ context, generatorKey })

    const key = new ErlangVariable({ name: 'Key', depth })
    const variable = new ErlangVariable({ name: 'Value', depth })
    const map = new ErlangVariable({ name: 'Map', depth })

    const value: Maybe<ErlangJsonValue> = schema.map((schema) =>
      toErlangJsonValue({
        destinationPath,
        schema,
        required: true,
        context,
        subject: variable,
        depth: depth + 1,
      })
    )

    this.value = value.valueOrElse(() =>
      new ErlangJsonUnknown({ context, generatorKey, subject: variable })
    )

    this.association = new ErlangAssociation({
      key: new ErlangLocalType('binary'),
      value: this.value,
    })

    const entry = new ErlangAssociation({ key, value: this.value.decoder })

    this.clause = new ErlangClause({
      head: new ErlangJsonFoldHead({ key, value: variable, map }),
      body: new ErlangMapUpdate({ map, association: entry }),
    })

    // A map whose values are the same in JSON and in Erlang is the map
    // as it is.
    this.decoder = this.value.decoder.identity
      ? new ErlangJsonPass(subject)
      : new ErlangJsonEntries({ subject, key, value: variable, entry })
  }

  override toString(): string {
    return `${this.association}`
  }
}

type ErlangJsonFoldArgs = {
  /** The variable that holds the JSON object. */
  subject: Stringable
  /** A clause for each property, and then the clause for any other key. */
  clauses: Stringable[]
}

/**
 * The code that reads an object with properties: a fold over the keys of
 * the JSON object, with a clause for each property.
 *
 * ```erlang
 * maps:fold(
 *     fun
 *         (<<"id">>, Value, Map) ->
 *             Map#{id => Value};
 *         (_, _, Map) ->
 *             Map
 *     end,
 *     #{},
 *     Json
 * )
 * ```
 *
 * The atoms are written out, so a key from outside never makes a new
 * atom. A key that is no property is left out, or kept with its binary
 * key when the object has `additionalProperties`. A property that the
 * JSON does not have is not in the map: `ErlangJsonRequired` checks the
 * required ones.
 */
class ErlangJsonFold {
  identity = false as const
  function: ErlangIndented
  subject: Stringable

  constructor({ subject, clauses }: ErlangJsonFoldArgs) {
    this.subject = subject
    this.function = new ErlangIndented(new ErlangFun(clauses))
  }

  toString(): string {
    return `maps:fold(
${this.function},
    #{},
    ${this.subject}
)`
  }
}

type ErlangJsonRequiredArgs = {
  /** Each required key, as a pattern: `id := _`. */
  keys: ErlangExactAssociation[]
  /** The code that reads the object. */
  decoder: ErlangJsonFold
}

/**
 * The code that reads an object with required properties: the map that
 * the fold gives must have each of their keys.
 *
 * ```erlang
 * #{id := _, name := _} = maps:fold(…)
 * ```
 *
 * The match gives the map. JSON that does not have a required key fails
 * it (`badmatch`), so `from_json/1` never gives a value that is not of
 * its type for that reason.
 */
class ErlangJsonRequired {
  identity = false as const
  keys: List<ErlangExactAssociation>
  decoder: ErlangJsonFold

  constructor({ keys, decoder }: ErlangJsonRequiredArgs) {
    this.keys = new List(keys)
    this.decoder = decoder
  }

  toString(): string {
    return `#{${this.keys}} = ${this.decoder}`
  }
}

type ErlangJsonSkipClauseArgs = {
  depth: number
}

/** The last clause of a fold for an object with no `additionalProperties`: any other key is left out. */
class ErlangJsonSkipClause {
  clause: ErlangClause

  constructor({ depth }: ErlangJsonSkipClauseArgs) {
    const map = new ErlangVariable({ name: 'Map', depth })

    this.clause = new ErlangClause({
      head: new ErlangJsonFoldHead({ key: '_', value: '_', map }),
      body: map,
    })
  }

  toString(): string {
    return `${this.clause}`
  }
}

type ErlangJsonFoldHeadArgs = {
  key: Stringable
  value: Stringable
  map: Stringable
}

/** The parameters of one clause of a fold: the key, its value, and the map so far. */
class ErlangJsonFoldHead {
  key: Stringable
  value: Stringable
  map: Stringable

  constructor({ key, value, map }: ErlangJsonFoldHeadArgs) {
    this.key = key
    this.value = value
    this.map = map
  }

  toString(): string {
    return `(${this.key}, ${this.value}, ${this.map})`
  }
}

type ErlangJsonEntriesArgs = {
  /** The variable that holds the JSON object. */
  subject: Stringable
  /** The variable of one key. */
  key: ErlangVariable
  /** The variable of the value of that key. */
  value: ErlangVariable
  /** The key with its value, read by its decoder. */
  entry: ErlangAssociation
}

/**
 * The code that reads an object with `additionalProperties` only: each
 * value, read by its decoder, under its binary key.
 *
 * ```erlang
 * #{Key => price_model:from_json(Value) || Key := Value <- Json}
 * ```
 */
class ErlangJsonEntries {
  identity = false as const
  subject: Stringable
  key: ErlangVariable
  value: ErlangVariable
  entry: ErlangAssociation

  constructor({ subject, key, value, entry }: ErlangJsonEntriesArgs) {
    this.subject = subject
    this.key = key
    this.value = value
    this.entry = entry
  }

  toString(): string {
    return `#{${this.entry} || ${this.key} := ${this.value} <- ${this.subject}}`
  }
}
