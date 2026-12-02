import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasBoolean, OasInteger, OasNumber, OasRef, OasSchema } from '@skmtc/core/oas'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'

type ScalarArgs<Schema> = {
  context: GenerateContextType
  schema: Schema
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * A number: `Double`, or `Float` for the format `float`. It is the class
 * and not `double`: a component of the class can be `null`, which is the
 * absent value, and a list holds the class only.
 */
export class JacksonNumber extends JavaSnippet {
  type = 'number' as const
  schema: OasNumber
  modifiers: Modifiers

  constructor(
    { context, schema, modifiers, generatorKey }: ScalarArgs<OasNumber>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers
  }

  override toString(): string {
    return this.schema.format === 'float' ? 'Float' : 'Double'
  }
}

/** An integer: `Long`, or `Integer` for the format `int32`. */
export class JacksonInteger extends JavaSnippet {
  type = 'integer' as const
  schema: OasInteger
  modifiers: Modifiers

  constructor(
    { context, schema, modifiers, generatorKey }: ScalarArgs<OasInteger>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers
  }

  override toString(): string {
    return this.schema.format === 'int32' ? 'Integer' : 'Long'
  }
}

export class JacksonBoolean extends JavaSnippet {
  type = 'boolean' as const
  schema: OasBoolean
  modifiers: Modifiers

  constructor(
    { context, schema, modifiers, generatorKey }: ScalarArgs<OasBoolean>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers
  }

  override toString(): string {
    return 'Boolean'
  }
}

type JacksonUnknownArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  schema?: OasSchema | OasRef<'schema'>
}

/**
 * A schema that says nothing about its value: `Object`. It never throws.
 * Jackson reads any JSON into it: a `Map`, a `List`, a `String`, a number
 * or a `Boolean`.
 */
export class JacksonUnknown extends JavaSnippet {
  type = 'unknown' as const

  constructor({ context, generatorKey, schema }: JacksonUnknownArgs) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })
  }

  override toString(): string {
    return 'Object'
  }
}

type JacksonVoidArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
}

/** No value: `Void`, the type whose one value is `null`. */
export class JacksonVoid extends JavaSnippet {
  type = 'void' as const

  constructor({ context, generatorKey }: JacksonVoidArgs) {
    super({ context, generatorKey })
  }

  override toString(): string {
    return 'Void'
  }
}
