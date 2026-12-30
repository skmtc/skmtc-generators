import { PySnippet } from '@skmtc/lang-python'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasString } from '@skmtc/core/OasString'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import { applyModifiers } from './modifiers.ts'
import { PydanticLiteral } from './PydanticLiteral.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type PydanticStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: Modifiers
  destinationPath: WorkspacePath
  generatorKey: GeneratorKey
}

export class PydanticString extends PySnippet {
  type = 'string' as const
  stringSchema: OasString
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: Maybe<string>
  enums: Maybe<string[] | (string | null)[]>
  modifiers: Modifiers
  annotation: Maybe<PydanticLiteral> | PydanticStringFormat

  constructor(
    { context, stringSchema, generatorKey, destinationPath, modifiers }:
      PydanticStringArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: stringSchema.stackTrail.clone(),
    })

    this.stringSchema = stringSchema
    this.format = stringSchema.format
    this.enums = stringSchema.enums
    this.modifiers = modifiers

    const literal = this.enums.map((values) =>
      values.length === 0
        ? nothing
        : new PydanticLiteral({ context, destinationPath, values })
    )

    // A string with no enum, or with an empty one, has the type of its format.
    this.annotation = literal.isNothing()
      ? new PydanticStringFormat({
        context,
        destinationPath,
        format: this.format,
      })
      : literal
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
  destinationPath: WorkspacePath
  format: Maybe<string>
}

/** A string with no enum: `str`, or the type of its format. */
class PydanticStringFormat extends PySnippet {
  name: string

  constructor({ context, destinationPath, format }: PydanticStringFormatArgs) {
    super({ context })

    const formatType = format.map((format) => formatTypes.get(format) ?? nothing)

    this.name = formatType.map(({ name }) => name).valueOr('str')

    formatType.map(({ module, name }) =>
      this.register({ imports: { [module]: [name] }, destinationPath })
    )
  }

  override toString(): string {
    return this.name
  }
}
