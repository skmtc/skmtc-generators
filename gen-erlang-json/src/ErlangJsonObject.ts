import type { CustomValue } from '@skmtc/core/dsl'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasObject, OasRef, OasSchema } from '@skmtc/core/oas'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { ErlangAtom } from '@skmtc/lang-erlang/ErlangAtom'
import { ErlangClause } from '@skmtc/lang-erlang/ErlangClause'
import { ErlangComment } from '@skmtc/lang-erlang/ErlangComment'
import { ErlangFun } from '@skmtc/lang-erlang/ErlangFun'
import { ErlangIndented } from '@skmtc/lang-erlang/ErlangIndented'
import { ErlangList } from '@skmtc/lang-erlang/ErlangList'
import { ErlangMapType } from '@skmtc/lang-erlang/ErlangMapType'
import { ErlangSnippet } from '@skmtc/lang-erlang/ErlangSnippet'
import { toBinaryLiteral } from '@skmtc/lang-erlang/toBinaryLiteral'
import { toVariable } from './base.ts'
import { toErlangJsonType } from './ErlangJson.ts'
import {
  type ErlangJsonDecoder,
  toErlangJsonDecodeValue,
} from './ErlangJsonDecoder.ts'
import { ErlangJsonNull } from './ErlangJsonNullable.ts'
import { ErlangJsonPass, ErlangJsonUnknown } from './ErlangJsonScalars.ts'

type ErlangJsonObjectArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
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
 * is what `json:decode/1` gives.
 */
export class ErlangJsonObject extends ErlangSnippet {
  type = 'object' as const
  objectProperties: ErlangJsonFields | null
  recordProperties: ErlangJsonRecord | null
  modifiers: Modifiers
  map: ErlangMapType
  null: ErlangJsonNull

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers }:
      ErlangJsonObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.modifiers = modifiers
    this.null = new ErlangJsonNull(modifiers)

    const { additionalProperties } = objectSchema
    const hasProperties = !isEmpty(objectSchema.properties ?? {})

    this.objectProperties = hasProperties
      ? new ErlangJsonFields({
        context,
        generatorKey,
        destinationPath,
        objectSchema,
      })
      : null

    // An object that names no property says nothing against other keys.
    this.recordProperties = additionalProperties || !hasProperties
      ? new ErlangJsonRecord({
        context,
        generatorKey,
        destinationPath,
        schema: additionalProperties || true,
      })
      : null

    this.map = new ErlangMapType([
      ...(this.objectProperties?.fields ?? []),
      this.recordProperties,
    ])
  }

  override toString(): string {
    return `${this.map}${this.null}`
  }
}

type ErlangJsonFieldsArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  generatorKey: GeneratorKey
}

/** The properties of an object: one field of the map type for each. */
class ErlangJsonFields extends ErlangSnippet {
  fields: ErlangJsonField[]
  lines: ErlangList<ErlangJsonField>
  // The type of each property by its key: the contract that peers read.
  properties: Record<string, TypeSystemValue>

  constructor(
    { context, generatorKey, destinationPath, objectSchema }:
      ErlangJsonFieldsArgs,
  ) {
    super({ context, generatorKey })

    const { properties, required = [] } = objectSchema

    // `properties` is `null` on a nullable object with a `null` default.
    this.fields = Object.entries(properties ?? {}).map(([key, property]) =>
      new ErlangJsonField({
        context,
        destinationPath,
        key,
        property,
        // One type serves the request and the response. A `readOnly`
        // property is in responses only and a `writeOnly` one in requests
        // only, so neither can be required in the type.
        required: required.includes(key) && !property.isReadOnly() &&
          !property.isWriteOnly(),
      })
    )

    this.lines = ErlangList.toSequence(this.fields)

    this.properties = Object.fromEntries(
      this.fields.map((field) => [field.name, field.type]),
    )
  }

  override toString(): string {
    return `${this.lines}`
  }
}

type ErlangJsonFieldArgs = {
  context: GenerateContextType
  destinationPath: string
  key: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  required: boolean
}

/**
 * One property, as a field of a map type: its description as a comment,
 * its key as an atom, and its type. `:=` is a key that the map must have,
 * and `=>` is one that it can have.
 */
class ErlangJsonField {
  name: string
  comment: ErlangComment
  key: ErlangAtom
  required: boolean
  type: TypeSystemValue

  constructor(
    { context, destinationPath, key, property, required }: ErlangJsonFieldArgs,
  ) {
    this.name = key
    this.comment = new ErlangComment(
      'description' in property ? property.description : undefined,
    )
    this.key = new ErlangAtom(key)
    this.required = required

    this.type = toErlangJsonType({
      destinationPath,
      schema: property,
      required,
      context,
    })
  }

  toString(): string {
    return `${this.comment}${this.key} ${
      this.required ? ':=' : '=>'
    } ${this.type}`
  }
}

type ErlangJsonRecordArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: true | OasSchema | OasRef<'schema'>
  generatorKey: GeneratorKey
}

/**
 * The `additionalProperties` of an object, as a field of a map type: any
 * binary key, with a value of one type (`binary() => integer()`).
 * `additionalProperties: true` says nothing about the values.
 */
class ErlangJsonRecord extends ErlangSnippet {
  value: TypeSystemValue

  constructor(
    { context, generatorKey, destinationPath, schema }: ErlangJsonRecordArgs,
  ) {
    super({ context, generatorKey })

    this.value = schema === true
      ? new ErlangJsonUnknown({ context, generatorKey })
      : toErlangJsonType({ destinationPath, schema, required: true, context })
  }

  override toString(): string {
    return `binary() => ${this.value}`
  }
}

type ErlangJsonObjectDecoderArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  /** The variable that holds the JSON value. */
  subject: string
  depth: number
}

/**
 * The code that reads an object. `json:decode/1` gives a map with binary
 * keys. With properties, a fold makes the map with atom keys. With
 * `additionalProperties` of one type only, each value is read by its
 * decoder. With neither, the map is the value as it is.
 */
export class ErlangJsonObjectDecoder {
  identity: boolean
  value: ErlangJsonFold | ErlangJsonRecordDecoder | ErlangJsonPass

  constructor(args: ErlangJsonObjectDecoderArgs) {
    const { additionalProperties } = args.objectSchema
    const hasProperties = !isEmpty(args.objectSchema.properties ?? {})

    const record = typeof additionalProperties === 'object'
      ? new ErlangJsonRecordDecoder({ ...args, schema: additionalProperties })
      : new ErlangJsonPass(args)

    this.value = hasProperties ? new ErlangJsonFold(args) : record
    this.identity = this.value.identity
  }

  toString(): string {
    return `${this.value}`
  }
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
 * JSON does not have is not in the map.
 */
class ErlangJsonFold {
  identity = false as const
  function: ErlangIndented
  subject: string

  constructor(
    { context, destinationPath, objectSchema, subject, depth }:
      ErlangJsonObjectDecoderArgs,
  ) {
    this.subject = subject

    const { properties, additionalProperties } = objectSchema

    const scope = { context, destinationPath, depth }

    const clauses = Object.entries(properties ?? {}).map(([key, property]) =>
      new ErlangJsonPropertyClause({ ...scope, key, property })
    )

    const rest = additionalProperties
      ? new ErlangJsonRestClause({ ...scope, schema: additionalProperties })
      : new ErlangJsonSkipClause({ depth })

    this.function = new ErlangIndented(new ErlangFun([...clauses, rest]))
  }

  toString(): string {
    return `maps:fold(
${this.function},
    #{},
    ${this.subject}
)`
  }
}

type ErlangJsonPropertyClauseArgs = {
  context: GenerateContextType
  destinationPath: string
  key: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  depth: number
}

/** The clause of a fold for one property: it puts the value under the atom of the key. */
class ErlangJsonPropertyClause {
  clause: ErlangClause

  constructor(
    { context, destinationPath, key, property, depth }:
      ErlangJsonPropertyClauseArgs,
  ) {
    const value = toVariable('Value', depth)
    const map = toVariable('Map', depth)

    this.clause = new ErlangClause({
      head: new ErlangJsonFoldHead({ key: toBinaryLiteral(key), value, map }),
      body: new ErlangJsonPut({
        map,
        key: new ErlangAtom(key),
        value: toErlangJsonDecodeValue({
          context,
          destinationPath,
          schema: property,
          subject: value,
          depth: depth + 1,
        }),
      }),
    })
  }

  toString(): string {
    return `${this.clause}`
  }
}

type ErlangJsonRestClauseArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: true | OasSchema | OasRef<'schema'>
  depth: number
}

/** The last clause of a fold for an object with `additionalProperties`: any other key stays, as a binary. */
class ErlangJsonRestClause {
  clause: ErlangClause

  constructor(
    { context, destinationPath, schema, depth }: ErlangJsonRestClauseArgs,
  ) {
    const key = toVariable('Key', depth)
    const value = toVariable('Value', depth)
    const map = toVariable('Map', depth)

    this.clause = new ErlangClause({
      head: new ErlangJsonFoldHead({ key, value, map }),
      body: new ErlangJsonPut({
        map,
        key,
        value: schema === true
          ? new ErlangJsonPass({ subject: value })
          : toErlangJsonDecodeValue({
            context,
            destinationPath,
            schema,
            subject: value,
            depth: depth + 1,
          }),
      }),
    })
  }

  toString(): string {
    return `${this.clause}`
  }
}

type ErlangJsonSkipClauseArgs = {
  depth: number
}

/** The last clause of a fold for an object with no `additionalProperties`: any other key is left out. */
class ErlangJsonSkipClause {
  clause: ErlangClause

  constructor({ depth }: ErlangJsonSkipClauseArgs) {
    const map = toVariable('Map', depth)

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
  key: string
  value: string
  map: string
}

/** The parameters of one clause of a fold: the key, its value, and the map so far. */
class ErlangJsonFoldHead {
  key: string
  value: string
  map: string

  constructor({ key, value, map }: ErlangJsonFoldHeadArgs) {
    this.key = key
    this.value = value
    this.map = map
  }

  toString(): string {
    return `(${this.key}, ${this.value}, ${this.map})`
  }
}

type ErlangJsonPutArgs = {
  map: string
  key: ErlangAtom | string
  value: ErlangJsonDecoder
}

/** A map with one more key: `Map#{id => Value}`. */
class ErlangJsonPut {
  map: string
  key: ErlangAtom | string
  value: ErlangJsonDecoder

  constructor({ map, key, value }: ErlangJsonPutArgs) {
    this.map = map
    this.key = key
    this.value = value
  }

  toString(): string {
    return `${this.map}#{${this.key} => ${this.value}}`
  }
}

type ErlangJsonRecordDecoderArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasSchema | OasRef<'schema'>
  /** The variable that holds the JSON value. */
  subject: string
  depth: number
}

/**
 * The code that reads an object with `additionalProperties` only: each
 * value, read by its decoder, under its binary key.
 *
 * ```erlang
 * #{Key => price_model:from_json(Value) || Key := Value <- Json}
 * ```
 *
 * A map whose values are the same in JSON and in Erlang is the map as it
 * is.
 */
class ErlangJsonRecordDecoder {
  identity: boolean
  subject: string
  key: string
  item: string
  items: ErlangJsonDecoder

  constructor(
    { context, destinationPath, schema, subject, depth }:
      ErlangJsonRecordDecoderArgs,
  ) {
    this.subject = subject
    this.key = toVariable('Key', depth)
    this.item = toVariable('Value', depth)

    this.items = toErlangJsonDecodeValue({
      context,
      destinationPath,
      schema,
      subject: this.item,
      depth: depth + 1,
    })

    this.identity = this.items.identity
  }

  toString(): string {
    return this.identity
      ? this.subject
      : `#{${this.key} => ${this.items} || ${this.key} := ${this.item} <- ${this.subject}}`
  }
}
