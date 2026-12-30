import { PySnippet } from '@skmtc/lang-python'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { nothing } from '@skmtc/core/Nothing'
import type { OasBoolean } from '@skmtc/core/OasBoolean'
import type { OasInteger } from '@skmtc/core/OasInteger'
import type { OasNumber } from '@skmtc/core/OasNumber'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { applyModifiers } from './modifiers.ts'
import { PydanticExactLiteral } from './PydanticLiteral.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ScalarArgs<Schema> = {
  context: GenerateContextType
  schema: Schema
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

type EnumScalarArgs<Schema> = ScalarArgs<Schema> & { destinationPath: WorkspacePath }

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

/**
 * `int`, or the values of its enum: `ExactInt[Literal[1, 2]]`.
 *
 * An enum with a value that is not a safe integer stays `int`: the parser
 * has already rounded such a value, so a `Literal` could hold a wrong one.
 */
export class PydanticInteger extends PySnippet {
  type = 'integer' as const
  schema: OasInteger
  modifiers: Modifiers
  annotation: PydanticExactLiteral | 'int'

  constructor(
    { context, schema, modifiers, generatorKey, destinationPath }:
      EnumScalarArgs<OasInteger>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers

    this.annotation = schema.enums
      .map((enums: (number | null)[]) => {
        const integers = enums.filter((value) => value !== null)

        return integers.length > 0 && integers.every(Number.isSafeInteger)
          ? new PydanticExactLiteral({
            context,
            destinationPath,
            alias: 'ExactInt',
            values: enums,
          })
          : nothing
      })
      .valueOr('int')
  }

  override toString(): string {
    return applyModifiers(this.annotation, this.modifiers)
  }
}

/**
 * `bool`, or the one value of its enum: `ExactBool[Literal[True]]`.
 *
 * An enum with `true` and `false` limits nothing, so it stays `bool`.
 */
export class PydanticBoolean extends PySnippet {
  type = 'boolean' as const
  schema: OasBoolean
  modifiers: Modifiers
  annotation: PydanticExactLiteral | 'bool'

  constructor(
    { context, schema, modifiers, generatorKey, destinationPath }:
      EnumScalarArgs<OasBoolean>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.schema = schema
    this.modifiers = modifiers

    this.annotation = schema.enums
      .map((enums: (boolean | null)[]) => {
        const booleans = new Set(enums.filter((value) => value !== null))

        return booleans.size === 1
          ? new PydanticExactLiteral({
            context,
            destinationPath,
            alias: 'ExactBool',
            values: enums,
          })
          : nothing
      })
      .valueOr('bool')
  }

  override toString(): string {
    return applyModifiers(this.annotation, this.modifiers)
  }
}

type PydanticUnknownArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  schema: OasSchema | OasRef<'schema'>
}

/** A schema that says nothing about its value. It never throws. */
export class PydanticUnknown extends PySnippet {
  type = 'unknown' as const

  constructor({ context, generatorKey, schema }: PydanticUnknownArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })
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
