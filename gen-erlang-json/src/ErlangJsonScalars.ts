import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type {
  OasBoolean,
  OasInteger,
  OasNumber,
  OasRef,
  OasSchema,
} from '@skmtc/core/oas'
import { ErlangList } from '@skmtc/lang-erlang/ErlangList'
import { ErlangSnippet } from '@skmtc/lang-erlang/ErlangSnippet'
import { JSON_VALUE } from './base.ts'
import { ErlangJsonNull } from './ErlangJsonNullable.ts'

type ScalarArgs<Schema> = {
  context: GenerateContextType
  schema: Schema
  modifiers: Modifiers
  generatorKey: GeneratorKey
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

  constructor(
    { context, schema, modifiers, generatorKey }: ScalarArgs<OasNumber>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers
    this.null = new ErlangJsonNull(modifiers)
  }

  override toString(): string {
    return `number()${this.null}`
  }
}

/** The type of an integer with no enum. An Erlang integer has no size, so each format is this type. */
const INTEGER = 'integer()'

/** An integer: `integer()`, or its values for an enum (`1 | 2 | 3`). */
export class ErlangJsonInteger extends ErlangSnippet {
  type = 'integer' as const
  schema: OasInteger
  modifiers: Modifiers
  value: ErlangList<number> | typeof INTEGER
  null: ErlangJsonNull

  constructor(
    { context, schema, modifiers, generatorKey }: ScalarArgs<OasInteger>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers

    const values = ErlangList.toUnion(schema.enums ?? [])

    this.value = values.values.length === 0 ? INTEGER : values
    this.null = new ErlangJsonNull(modifiers)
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

  constructor(
    { context, schema, modifiers, generatorKey }: ScalarArgs<OasBoolean>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers
    this.null = new ErlangJsonNull(modifiers)
  }

  override toString(): string {
    return `boolean()${this.null}`
  }
}

type ErlangJsonUnknownArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  schema?: OasSchema | OasRef<'schema'>
}

/**
 * A schema that says nothing about its value: `json:decode_value()`, any
 * value that `json:decode/1` gives. It never throws. `null` is one of its
 * values.
 */
export class ErlangJsonUnknown extends ErlangSnippet {
  type = 'unknown' as const

  constructor({ context, generatorKey, schema }: ErlangJsonUnknownArgs) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })
  }

  override toString(): string {
    return JSON_VALUE
  }
}

type ErlangJsonVoidArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
}

/** No value: the atom `undefined`, which Erlang code uses for a value that is not there. */
export class ErlangJsonVoid extends ErlangSnippet {
  type = 'void' as const

  constructor({ context, generatorKey }: ErlangJsonVoidArgs) {
    super({ context, generatorKey })
  }

  override toString(): string {
    return 'undefined'
  }
}

type ErlangJsonPassArgs = {
  /** The variable that holds the JSON value. */
  subject: string
}

/**
 * The code that reads a value which is the same in JSON and in Erlang: a
 * binary, a number, a boolean, and a value of no known type. It is the
 * variable itself.
 */
export class ErlangJsonPass {
  identity = true as const
  subject: string

  constructor({ subject }: ErlangJsonPassArgs) {
    this.subject = subject
  }

  toString(): string {
    return this.subject
  }
}
