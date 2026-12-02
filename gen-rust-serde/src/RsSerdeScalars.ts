import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasBoolean, OasInteger, OasNumber, OasRef, OasSchema } from '@skmtc/core/oas'
import { RsSnippet } from '@skmtc/lang-rust/RsSnippet'
import { RsSerdeOptional } from './RsSerdeOptional.ts'

type ScalarArgs<Schema> = {
  context: GenerateContextType
  schema: Schema
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/** A number: `f64`, or `f32` for the format `float`. */
export class RsSerdeNumber extends RsSnippet {
  type = 'number' as const
  schema: OasNumber
  modifiers: Modifiers
  annotation: RsSerdeOptional

  constructor(
    { context, schema, modifiers, generatorKey }: ScalarArgs<OasNumber>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers

    this.annotation = new RsSerdeOptional({
      type: schema.format === 'float' ? 'f32' : 'f64',
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/** An integer: `i64`, or `i32` for the format `int32`. */
export class RsSerdeInteger extends RsSnippet {
  type = 'integer' as const
  schema: OasInteger
  modifiers: Modifiers
  annotation: RsSerdeOptional

  constructor(
    { context, schema, modifiers, generatorKey }: ScalarArgs<OasInteger>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers

    this.annotation = new RsSerdeOptional({
      type: schema.format === 'int32' ? 'i32' : 'i64',
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/** A boolean: `bool`. */
export class RsSerdeBoolean extends RsSnippet {
  type = 'boolean' as const
  schema: OasBoolean
  modifiers: Modifiers
  annotation: RsSerdeOptional

  constructor(
    { context, schema, modifiers, generatorKey }: ScalarArgs<OasBoolean>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers
    this.annotation = new RsSerdeOptional({ type: 'bool', modifiers })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type RsSerdeUnknownArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  modifiers: Modifiers
  schema?: OasSchema | OasRef<'schema'>
}

/**
 * A schema that says nothing about its value: `serde_json::Value`, any
 * JSON. It never throws. The path is written in full, so that a model
 * named `Value` does not hide it.
 */
export class RsSerdeUnknown extends RsSnippet {
  type = 'unknown' as const
  annotation: RsSerdeOptional

  constructor({ context, generatorKey, modifiers, schema }: RsSerdeUnknownArgs) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.annotation = new RsSerdeOptional({ type: 'serde_json::Value', modifiers })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type RsSerdeVoidArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
}

/** No value: the unit type. */
export class RsSerdeVoid extends RsSnippet {
  type = 'void' as const

  constructor({ context, generatorKey }: RsSerdeVoidArgs) {
    super({ context, generatorKey })
  }

  override toString(): string {
    return '()'
  }
}
