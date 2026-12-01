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
import { PydanticLiteral } from './PydanticLiteral.ts'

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

type EnumScalarArgs<Schema> = ScalarArgs<Schema> & { destinationPath: string }

/** An integer: `int`, or `Literal[1, 2]` for an enum. */
export class PydanticInteger extends PySnippet {
  type = 'integer' as const
  schema: OasInteger
  modifiers: Modifiers
  annotation: PydanticLiteral | 'int'

  constructor(
    { context, schema, modifiers, destinationPath, generatorKey }:
      EnumScalarArgs<OasInteger>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    const { enums = [] } = schema

    this.schema = schema
    this.modifiers = modifiers

    // JavaScript has already rounded a value that is not a safe integer,
    // so a `Literal` could hold another value than the document.
    this.annotation = enums.length === 0 ||
        enums.some((value) => value !== null && !Number.isSafeInteger(value))
      ? 'int'
      : new PydanticLiteral({ context, destinationPath, values: enums })
  }

  override toString(): string {
    return applyModifiers(this.annotation, this.modifiers)
  }
}

/** A boolean: `bool`, or `Literal[True]` for an enum of one value. */
export class PydanticBoolean extends PySnippet {
  type = 'boolean' as const
  schema: OasBoolean
  modifiers: Modifiers
  annotation: PydanticLiteral | 'bool'

  constructor(
    { context, schema, modifiers, destinationPath, generatorKey }:
      EnumScalarArgs<OasBoolean>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    const { enums = [] } = schema

    this.schema = schema
    this.modifiers = modifiers

    // An enum with both values limits nothing.
    this.annotation = enums.length === 0 ||
        (enums.includes(true) && enums.includes(false))
      ? 'bool'
      : new PydanticLiteral({ context, destinationPath, values: enums })
  }

  override toString(): string {
    return applyModifiers(this.annotation, this.modifiers)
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
