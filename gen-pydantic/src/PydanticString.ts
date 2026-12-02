import { PySnippet } from '@skmtc/lang-python'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasString } from '@skmtc/core/OasString'
import { applyModifiers } from './modifiers.ts'
import { PydanticLiteral } from './PydanticLiteral.ts'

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
