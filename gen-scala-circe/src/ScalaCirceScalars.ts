import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { nothing } from '@skmtc/core/Nothing'
import type { OasBoolean } from '@skmtc/core/OasBoolean'
import type { OasInteger } from '@skmtc/core/OasInteger'
import type { OasNumber } from '@skmtc/core/OasNumber'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'
import { scalaTypes } from '@skmtc/lang-scala/scalaTypes'
import { JSON_TYPE } from './base.ts'
import { ScalaCirceOptional } from './ScalaCirceOptional.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ScalarArgs<Schema> = {
  context: GenerateContextType
  schema: Schema
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/** A number: `Double`, or `Float` for the format `float`. */
export class ScalaCirceNumber extends ScalaSnippet {
  type = 'number' as const
  schema: OasNumber
  modifiers: Modifiers
  annotation: ScalaCirceOptional

  constructor(
    { context, schema, modifiers, generatorKey }: ScalarArgs<OasNumber>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers

    this.annotation = new ScalaCirceOptional({
      type: schema.format
        .map((format) => (format === 'float' ? scalaTypes.float : nothing))
        .valueOr(scalaTypes.double),
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/** An integer: `Long`, or `Int` for the format `int32`. */
export class ScalaCirceInteger extends ScalaSnippet {
  type = 'integer' as const
  schema: OasInteger
  modifiers: Modifiers
  annotation: ScalaCirceOptional

  constructor(
    { context, schema, modifiers, generatorKey }: ScalarArgs<OasInteger>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers

    this.annotation = new ScalaCirceOptional({
      type: schema.format
        .map((format) => (format === 'int32' ? scalaTypes.int : nothing))
        .valueOr(scalaTypes.long),
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

export class ScalaCirceBoolean extends ScalaSnippet {
  type = 'boolean' as const
  schema: OasBoolean
  modifiers: Modifiers
  annotation: ScalaCirceOptional

  constructor(
    { context, schema, modifiers, generatorKey }: ScalarArgs<OasBoolean>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers
    this.annotation = new ScalaCirceOptional({ type: scalaTypes.boolean, modifiers })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type ScalaCirceUnknownArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  modifiers: Modifiers
  generatorKey: GeneratorKey
  schema?: OasSchema | OasRef<'schema'>
}

/**
 * A schema that says nothing about its value: `Json`, the JSON of the
 * value as the API sent it. It never throws.
 */
export class ScalaCirceUnknown extends ScalaSnippet {
  type = 'unknown' as const
  annotation: ScalaCirceOptional

  constructor(
    { context, destinationPath, modifiers, generatorKey, schema }: ScalaCirceUnknownArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.annotation = new ScalaCirceOptional({ type: JSON_TYPE.name, modifiers })

    this.register({ imports: { [JSON_TYPE.module]: [JSON_TYPE.name] }, destinationPath })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type ScalaCirceVoidArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
}

/** No value: `Unit`. */
export class ScalaCirceVoid extends ScalaSnippet {
  type = 'void' as const

  constructor({ context, generatorKey }: ScalaCirceVoidArgs) {
    super({ context, generatorKey })
  }

  override toString(): string {
    return scalaTypes.unit
  }
}
