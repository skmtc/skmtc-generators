import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { nothing } from '@skmtc/core/Nothing'
import type { OasBoolean } from '@skmtc/core/OasBoolean'
import type { OasInteger } from '@skmtc/core/OasInteger'
import type { OasNumber } from '@skmtc/core/OasNumber'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { SwiftSnippet } from '@skmtc/lang-swift/SwiftSnippet'
import { INTEGER_TYPES, JSON_VALUE } from './base.ts'
import { SwiftCodableOptional } from './SwiftCodableOptional.ts'

type ScalarArgs<Schema> = {
  context: GenerateContextType
  schema: Schema
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/** A number: `Double`, or `Float` for the format `float`. */
export class SwiftCodableNumber extends SwiftSnippet {
  type = 'number' as const
  schema: OasNumber
  modifiers: Modifiers
  annotation: SwiftCodableOptional

  constructor(
    { context, schema, modifiers, generatorKey }: ScalarArgs<OasNumber>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers

    this.annotation = new SwiftCodableOptional({
      type: schema.format.map((format) => (format === 'float' ? 'Float' : 'Double')).valueOr('Double'),
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/** An integer: `Int`, or `Int32` and `Int64` for the format of that name. */
export class SwiftCodableInteger extends SwiftSnippet {
  type = 'integer' as const
  schema: OasInteger
  modifiers: Modifiers
  annotation: SwiftCodableOptional

  constructor(
    { context, schema, modifiers, generatorKey }: ScalarArgs<OasInteger>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers

    this.annotation = new SwiftCodableOptional({
      type: schema.format.map((format) => INTEGER_TYPES.get(format) ?? nothing).valueOr('Int'),
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

export class SwiftCodableBoolean extends SwiftSnippet {
  type = 'boolean' as const
  schema: OasBoolean
  modifiers: Modifiers
  annotation: SwiftCodableOptional

  constructor(
    { context, schema, modifiers, generatorKey }: ScalarArgs<OasBoolean>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers
    this.annotation = new SwiftCodableOptional({ type: 'Bool', modifiers })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type SwiftCodableUnknownArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  modifiers: Modifiers
  schema?: OasSchema | OasRef<'schema'>
}

/**
 * A schema that says nothing about its value: `JSONValue`, the type of
 * `base-files/JSONValue.swift` that holds any JSON. It never throws.
 */
export class SwiftCodableUnknown extends SwiftSnippet {
  type = 'unknown' as const
  annotation: SwiftCodableOptional

  constructor(
    { context, generatorKey, modifiers, schema }: SwiftCodableUnknownArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.annotation = new SwiftCodableOptional({ type: JSON_VALUE, modifiers })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type SwiftCodableVoidArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
}

/** No value: `Void`, the empty tuple. */
export class SwiftCodableVoid extends SwiftSnippet {
  type = 'void' as const

  constructor({ context, generatorKey }: SwiftCodableVoidArgs) {
    super({ context, generatorKey })
  }

  override toString(): string {
    return 'Void'
  }
}
