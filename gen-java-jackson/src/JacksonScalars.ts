import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasBoolean } from '@skmtc/core/OasBoolean'
import type { OasInteger } from '@skmtc/core/OasInteger'
import type { OasNumber } from '@skmtc/core/OasNumber'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import { GENERATOR_KEY } from './base.ts'

type ScalarArgs<Schema> = {
  context: GenerateContextType
  schema: Schema
}

/**
 * A number: `Double`, or `Float` for the format `float`. It is the class
 * and not `double`: a component of the class can be `null`, which is the
 * absent value, and a list holds the class only.
 */
export class JacksonNumber extends JavaSnippet {
  format: string | undefined

  constructor({ context, schema }: ScalarArgs<OasNumber>) {
    super({
      context,
      generatorKey: GENERATOR_KEY,
      stackTrail: schema.stackTrail.clone(),
    })

    this.format = schema.format
  }

  override toString(): string {
    return this.format === 'float' ? 'Float' : 'Double'
  }
}

/** An integer: `Long`, or `Integer` for the format `int32`. */
export class JacksonInteger extends JavaSnippet {
  format: string | undefined

  constructor({ context, schema }: ScalarArgs<OasInteger>) {
    super({
      context,
      generatorKey: GENERATOR_KEY,
      stackTrail: schema.stackTrail.clone(),
    })

    this.format = schema.format
  }

  override toString(): string {
    return this.format === 'int32' ? 'Integer' : 'Long'
  }
}

export class JacksonBoolean extends JavaSnippet {
  constructor({ context, schema }: ScalarArgs<OasBoolean>) {
    super({
      context,
      generatorKey: GENERATOR_KEY,
      stackTrail: schema.stackTrail.clone(),
    })
  }

  override toString(): string {
    return 'Boolean'
  }
}

/**
 * A schema that says nothing about its value: `Object`. It never throws.
 * Jackson reads any JSON into it: a `Map`, a `List`, a `String`, a number
 * or a `Boolean`.
 */
export class JacksonUnknown extends JavaSnippet {
  constructor({ context }: { context: GenerateContextType }) {
    super({ context, generatorKey: GENERATOR_KEY })
  }

  override toString(): string {
    return 'Object'
  }
}

/** No value: `Void`, the type whose one value is `null`. */
export class JacksonVoid extends JavaSnippet {
  constructor({ context }: { context: GenerateContextType }) {
    super({ context, generatorKey: GENERATOR_KEY })
  }

  override toString(): string {
    return 'Void'
  }
}
