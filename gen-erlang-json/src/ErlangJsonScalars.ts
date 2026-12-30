import { List } from '@skmtc/core/List'
import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { nothing } from '@skmtc/core/Nothing'
import type { OasBoolean } from '@skmtc/core/OasBoolean'
import type { OasInteger } from '@skmtc/core/OasInteger'
import type { OasNumber } from '@skmtc/core/OasNumber'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { Stringable } from '@skmtc/core/Stringable'
import { ErlangLocalType } from '@skmtc/lang-erlang/ErlangLocalType'
import { ErlangRemoteType } from '@skmtc/lang-erlang/ErlangRemoteType'
import { ErlangSnippet } from '@skmtc/lang-erlang/ErlangSnippet'
import { ErlangJsonNull } from './ErlangJsonNullable.ts'

type ScalarArgs<Schema> = {
  context: GenerateContextType
  schema: Schema
  modifiers: Modifiers
  generatorKey: GeneratorKey
  /** The variable that holds the JSON value. */
  subject: Stringable
}

/**
 * The code that reads a value which is the same in JSON and in Erlang: a
 * binary, a number, a boolean, and a value of no known type. It is the
 * variable itself.
 */
export class ErlangJsonPass {
  identity = true as const
  subject: Stringable

  constructor(subject: Stringable) {
    this.subject = subject
  }

  toString(): string {
    return `${this.subject}`
  }
}

/**
 * `json:decode_value()`: any value that `json:decode/1` of OTP gives. It
 * is the type of a value that the document says nothing about, and of the
 * JSON that a `from_json/1` reads.
 */
export class ErlangJsonDecodeValue {
  type: ErlangRemoteType

  constructor() {
    this.type = new ErlangRemoteType({ module: 'json', name: 'decode_value' })
  }

  toString(): string {
    return `${this.type}`
  }
}

/**
 * A number: `number()`, for each format. `json:decode/1` gives `1` as an
 * integer and `1.0` as a float, so a JSON number is not always a
 * `float()`.
 */
export class ErlangJsonNumber extends ErlangSnippet {
  type = 'number' as const
  schema: OasNumber
  modifiers: Modifiers
  null: ErlangJsonNull
  decoder: ErlangJsonPass

  constructor(
    { context, schema, modifiers, generatorKey, subject }: ScalarArgs<
      OasNumber
    >,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers
    this.null = new ErlangJsonNull(modifiers)
    this.decoder = new ErlangJsonPass(subject)
  }

  override toString(): string {
    return `number()${this.null}`
  }
}

/**
 * An integer: `integer()`, or its values for an enum (`1 | 2 | 3`). An
 * Erlang integer has no size, so each format is this type.
 */
export class ErlangJsonInteger extends ErlangSnippet {
  type = 'integer' as const
  schema: OasInteger
  modifiers: Modifiers
  value: List<number> | ErlangLocalType
  null: ErlangJsonNull
  decoder: ErlangJsonPass

  constructor(
    { context, schema, modifiers, generatorKey, subject }: ScalarArgs<
      OasInteger
    >,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers

    // An enum with no number in it is `integer()`, as no enum is.
    this.value = schema.enums
      .map((enums) => new List(enums.flatMap((value) => value === null ? [] : [value]), ' | '))
      .map((values) => (values.isNothing() ? nothing : values))
      .valueOr(new ErlangLocalType('integer'))

    this.null = new ErlangJsonNull(modifiers)
    this.decoder = new ErlangJsonPass(subject)
  }

  override toString(): string {
    return `${this.value}${this.null}`
  }
}

/** A boolean: `boolean()`, the atoms `true` and `false`. */
export class ErlangJsonBoolean extends ErlangSnippet {
  type = 'boolean' as const
  schema: OasBoolean
  modifiers: Modifiers
  null: ErlangJsonNull
  decoder: ErlangJsonPass

  constructor(
    { context, schema, modifiers, generatorKey, subject }: ScalarArgs<
      OasBoolean
    >,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers
    this.null = new ErlangJsonNull(modifiers)
    this.decoder = new ErlangJsonPass(subject)
  }

  override toString(): string {
    return `boolean()${this.null}`
  }
}

type ErlangJsonUnknownArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  schema?: OasSchema | OasRef<'schema'>
  /** The variable that holds the JSON value. */
  subject: Stringable
}

/**
 * A schema that says nothing about its value: `json:decode_value()`, any
 * value that `json:decode/1` gives. It never throws. `null` is one of its
 * values.
 */
export class ErlangJsonUnknown extends ErlangSnippet {
  type = 'unknown' as const
  value: ErlangJsonDecodeValue
  decoder: ErlangJsonPass

  constructor(
    { context, generatorKey, schema, subject }: ErlangJsonUnknownArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.value = new ErlangJsonDecodeValue()
    this.decoder = new ErlangJsonPass(subject)
  }

  override toString(): string {
    return `${this.value}`
  }
}

type ErlangJsonVoidArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  /** The variable that holds the JSON value. */
  subject: Stringable
}

/** No value: the atom `undefined`, which Erlang code uses for a value that is not there. */
export class ErlangJsonVoid extends ErlangSnippet {
  type = 'void' as const
  decoder: ErlangJsonPass

  constructor({ context, generatorKey, subject }: ErlangJsonVoidArgs) {
    super({ context, generatorKey })

    this.decoder = new ErlangJsonPass(subject)
  }

  override toString(): string {
    return 'undefined'
  }
}

type ErlangJsonCustomArgs = {
  value: CustomValue
  /** The variable that holds the JSON value. */
  subject: Stringable
}

/** A value that another generator put in the place of a schema: it renders as it is. */
export class ErlangJsonCustom {
  type = 'custom' as const
  value: CustomValue
  decoder: ErlangJsonPass

  constructor({ value, subject }: ErlangJsonCustomArgs) {
    this.value = value
    this.decoder = new ErlangJsonPass(subject)
  }

  toString(): string {
    return `${this.value}`
  }
}
