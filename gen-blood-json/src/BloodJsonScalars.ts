import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasBoolean } from '@skmtc/core/OasBoolean'
import type { OasInteger } from '@skmtc/core/OasInteger'
import type { OasNumber } from '@skmtc/core/OasNumber'
import type { OasUnknown } from '@skmtc/core/OasUnknown'
import { BloodSnippet } from '@skmtc/lang-blood/BloodSnippet'
import { BloodJsonOption } from './BloodJsonOption.ts'

type ScalarArgs<Schema> = {
  context: GenerateContextType
  schema: Schema
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/** A number: `f64`, or `f32` for the format `float`. */
export class BloodJsonNumber extends BloodSnippet {
  type = 'number' as const
  modifiers: Modifiers
  annotation: BloodJsonOption

  constructor({ context, schema, modifiers, generatorKey }: ScalarArgs<OasNumber>) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
    this.annotation = new BloodJsonOption(
      schema.format.map((format) => (format === 'float' ? 'f32' : 'f64')).valueOr('f64'),
      modifiers,
    )
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/** An integer: `i64`, or `i32` for the format `int32`. */
export class BloodJsonInteger extends BloodSnippet {
  type = 'integer' as const
  modifiers: Modifiers
  annotation: BloodJsonOption

  constructor({ context, schema, modifiers, generatorKey }: ScalarArgs<OasInteger>) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
    this.annotation = new BloodJsonOption(
      schema.format.map((format) => (format === 'int32' ? 'i32' : 'i64')).valueOr('i64'),
      modifiers,
    )
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/** A boolean: `bool`. */
export class BloodJsonBoolean extends BloodSnippet {
  type = 'boolean' as const
  modifiers: Modifiers
  annotation: BloodJsonOption

  constructor({ context, schema, modifiers, generatorKey }: ScalarArgs<OasBoolean>) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
    this.annotation = new BloodJsonOption('bool', modifiers)
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type BloodJsonUnknownArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  modifiers: Modifiers
  schema?: OasUnknown
}

/** A schema that says nothing about its value: `std.json.Value`, any JSON. */
export class BloodJsonUnknown extends BloodSnippet {
  type = 'unknown' as const
  annotation: BloodJsonOption

  constructor({ context, generatorKey, modifiers, schema }: BloodJsonUnknownArgs) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.annotation = new BloodJsonOption('std.json.Value', modifiers)
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type BloodJsonVoidArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
}

/** No value: `()`. */
export class BloodJsonVoid extends BloodSnippet {
  type = 'void' as const

  constructor({ context, generatorKey }: BloodJsonVoidArgs) {
    super({ context, generatorKey })
  }

  override toString(): string {
    return '()'
  }
}
