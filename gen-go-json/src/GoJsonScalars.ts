import { GoSnippet } from '@skmtc/lang-go'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasBoolean } from '@skmtc/core/OasBoolean'
import type { OasInteger } from '@skmtc/core/OasInteger'
import type { OasNumber } from '@skmtc/core/OasNumber'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { GoJsonOptional } from './GoJsonOptional.ts'

type ScalarArgs<Schema> = {
  context: GenerateContextType
  schema: Schema
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/** A number: `float64`, or `float32` for the format `float`. */
export class GoJsonNumber extends GoSnippet {
  type = 'number' as const
  schema: OasNumber
  modifiers: Modifiers
  annotation: GoJsonOptional

  constructor(
    { context, schema, modifiers, generatorKey }: ScalarArgs<OasNumber>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers

    this.annotation = new GoJsonOptional({
      type: schema.format.map((format) => format === 'float' ? 'float32' : 'float64')
        .valueOr('float64'),
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/** An integer: `int64`, or `int32` for the format `int32`. */
export class GoJsonInteger extends GoSnippet {
  type = 'integer' as const
  schema: OasInteger
  modifiers: Modifiers
  annotation: GoJsonOptional

  constructor(
    { context, schema, modifiers, generatorKey }: ScalarArgs<OasInteger>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers

    this.annotation = new GoJsonOptional({
      type: schema.format.map((format) => format === 'int32' ? 'int32' : 'int64')
        .valueOr('int64'),
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

export class GoJsonBoolean extends GoSnippet {
  type = 'boolean' as const
  schema: OasBoolean
  modifiers: Modifiers
  annotation: GoJsonOptional

  constructor(
    { context, schema, modifiers, generatorKey }: ScalarArgs<OasBoolean>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers
    this.annotation = new GoJsonOptional({ type: 'bool', modifiers })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type GoJsonUnknownArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  schema?: OasSchema | OasRef<'schema'>
}

/**
 * A schema that says nothing about its value: `any`. It never throws.
 * `any` can be `nil`, so it is never a pointer.
 */
export class GoJsonUnknown extends GoSnippet {
  type = 'unknown' as const

  constructor({ context, generatorKey, schema }: GoJsonUnknownArgs) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })
  }

  override toString(): string {
    return 'any'
  }
}

type GoJsonVoidArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
}

/** No value: the empty struct. */
export class GoJsonVoid extends GoSnippet {
  type = 'void' as const

  constructor({ context, generatorKey }: GoJsonVoidArgs) {
    super({ context, generatorKey })
  }

  override toString(): string {
    return 'struct{}'
  }
}
