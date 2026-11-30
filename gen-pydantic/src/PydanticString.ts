import {
  PySnippet,
  PySubscript,
  toStringLiteral,
} from '@skmtc/lang-python'
import type {
  GenerateContextType,
  GeneratorKey,
  Modifiers,
  OasString,
} from '@skmtc/core'
import { applyModifiers } from './modifiers.ts'

type PydanticStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: Modifiers
  destinationPath: string
  generatorKey: GeneratorKey
}

export class PydanticString extends PySnippet {
  type = 'string' as const
  stringSchema: OasString
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: string | undefined
  enums: string[] | (string | null)[] | undefined
  modifiers: Modifiers
  annotation: PydanticLiteral | PydanticStringFormat

  constructor(
    { context, stringSchema, generatorKey, destinationPath, modifiers }:
      PydanticStringArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: stringSchema.stackTrail.clone(),
    })

    const { enums = [], format } = stringSchema

    this.stringSchema = stringSchema
    this.format = format
    this.enums = stringSchema.enums
    this.modifiers = modifiers

    this.annotation = enums.length === 0
      ? new PydanticStringFormat({ context, destinationPath, format })
      : new PydanticLiteral({ context, destinationPath, values: enums })
  }

  override toString(): string {
    return applyModifiers(this.annotation, this.modifiers)
  }
}

type PydanticLiteralArgs = {
  context: GenerateContextType
  destinationPath: string
  values: (string | null)[]
}

/** An enum: `Literal["pending", "shipped"]`. */
class PydanticLiteral extends PySnippet {
  annotation: PySubscript

  constructor({ context, destinationPath, values }: PydanticLiteralArgs) {
    super({ context })

    this.annotation = new PySubscript({
      value: 'Literal',
      items: values.map((value) => new LiteralValue(value)),
    })

    this.register({ imports: { typing: ['Literal'] }, destinationPath })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/** One member of an enum. `null` is a member of an OpenAPI 3.1 enum. */
class LiteralValue {
  value: string | null

  constructor(value: string | null) {
    this.value = value
  }

  toString(): string {
    return this.value === null ? 'None' : toStringLiteral(this.value)
  }
}

/** The Python type that pydantic parses each string format into. */
const formatTypes: ReadonlyMap<string, { module: string; name: string }> =
  new Map([
    ['date-time', { module: 'datetime', name: 'datetime' }],
    ['date', { module: 'datetime', name: 'date' }],
    ['uuid', { module: 'uuid', name: 'UUID' }],
  ])

type PydanticStringFormatArgs = {
  context: GenerateContextType
  destinationPath: string
  format: string | undefined
}

/** A string with no enum: `str`, or the type of its format. */
class PydanticStringFormat extends PySnippet {
  name: string

  constructor({ context, destinationPath, format }: PydanticStringFormatArgs) {
    super({ context })

    const formatType = formatTypes.get(format ?? '')

    this.name = formatType?.name ?? 'str'

    if (formatType !== undefined) {
      this.register({
        imports: { [formatType.module]: [formatType.name] },
        destinationPath,
      })
    }
  }

  override toString(): string {
    return this.name
  }
}
