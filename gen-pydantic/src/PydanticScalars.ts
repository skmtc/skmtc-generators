import { PySnippet } from '@skmtc/lang-python'
import type {
  GenerateContextType,
  GeneratorKey,
  Modifiers,
  OasBoolean,
  OasInteger,
  OasNumber,
  OasRef,
  OasSchema,
} from '@skmtc/core'
import { applyModifiers } from './modifiers.ts'

type ScalarArgs<Schema> = {
  context: GenerateContextType
  schema: Schema
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

export class PydanticNumber extends PySnippet {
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
    return applyModifiers('float', this.modifiers)
  }
}

export class PydanticInteger extends PySnippet {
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
    return applyModifiers('int', this.modifiers)
  }
}

export class PydanticBoolean extends PySnippet {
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
    return applyModifiers('bool', this.modifiers)
  }
}

type PydanticUnknownArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  schema?: OasSchema | OasRef<'schema'>
}

/** A schema that says nothing about its value. It never throws. */
export class PydanticUnknown extends PySnippet {
  type = 'unknown' as const

  constructor({ context, generatorKey, schema }: PydanticUnknownArgs) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })
  }

  override toString(): string {
    // `object` and not `Any`: a reader must narrow the value before use.
    return 'object'
  }
}

type PydanticVoidArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
}

export class PydanticVoid extends PySnippet {
  type = 'void' as const

  constructor({ context, generatorKey }: PydanticVoidArgs) {
    super({ context, generatorKey })
  }

  override toString(): string {
    return 'None'
  }
}
